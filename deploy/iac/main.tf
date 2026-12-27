# INST-03 — Socle Cloud Infrastructure-as-Code (OpenTofu / Terraform) pour RJS Forecast.
# Provisionne : réseau privé (VPC), pare-feu strict (80/443 + SSH restreint), volume PostgreSQL 17 chiffré,
# bucket S3 sauvegardes 3-2-1 chiffrées avec Object Lock anti-ransomware, et VM bootstrappée via cloud-init.

terraform {
  required_version = ">= 1.7.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.75"
    }
  }
}

provider "aws" {
  region = var.region

  default_tags {
    tags = {
      Project     = "rjs-forecast"
      Instance    = var.instance_code
      Environment = var.environment
      ManagedBy   = "opentofu"
    }
  }
}

locals {
  name_prefix = "rjs-forecast-${var.instance_code}"
}

# --- 1. Réseau privé dédié (VPC + sous-réseau + routage sortant) ---
resource "aws_vpc" "private_net" {
  cidr_block           = var.vpc_cidr
  enable_dns_hostnames = true
  enable_dns_support   = true

  tags = {
    Name = "${local.name_prefix}-vpc"
  }
}

resource "aws_internet_gateway" "igw" {
  vpc_id = aws_vpc.private_net.id

  tags = {
    Name = "${local.name_prefix}-igw"
  }
}

resource "aws_subnet" "app" {
  vpc_id                  = aws_vpc.private_net.id
  cidr_block              = var.subnet_cidr
  availability_zone       = var.availability_zone
  map_public_ip_on_launch = true

  tags = {
    Name = "${local.name_prefix}-subnet"
  }
}

resource "aws_route_table" "app" {
  vpc_id = aws_vpc.private_net.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.igw.id
  }

  tags = {
    Name = "${local.name_prefix}-rt"
  }
}

resource "aws_route_table_association" "app" {
  subnet_id      = aws_subnet.app.id
  route_table_id = aws_route_table.app.id
}

# --- 2. Pare-feu strict (HTTP 80 pour ACME, HTTPS 443, SSH restreint par CIDR opérateur) ---
resource "aws_security_group" "forecast_fw" {
  name        = "${local.name_prefix}-fw"
  description = "Pare-feu RJS Forecast : 80/443 publics (Caddy TLS), SSH restreint, aucun port PG/API/metrics expose."
  vpc_id      = aws_vpc.private_net.id

  ingress {
    description = "HTTP (challenge ACME Let's Encrypt et redirection HTTPS)"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTPS (Caddy TLS devant site-server.mjs)"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  dynamic "ingress" {
    for_each = length(var.ssh_allowed_cidrs) > 0 ? [1] : []
    content {
      description = "Administration SSH restreinte aux adresses opérateur"
      from_port   = 22
      to_port     = 22
      protocol    = "tcp"
      cidr_blocks = var.ssh_allowed_cidrs
    }
  }

  egress {
    description = "Sortie contrôlée (mises à jour OS, ACME, sauvegardes S3)"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${local.name_prefix}-fw"
  }
}

# --- 3. Volume bloc séparé et chiffré pour PostgreSQL 17 (/var/lib/postgresql) ---
resource "aws_ebs_volume" "postgres_data" {
  availability_zone = var.availability_zone
  size              = var.pg_volume_size_gb
  type              = "gp3"
  encrypted         = true

  tags = {
    Name = "${local.name_prefix}-pg17-data"
    Role = "postgresql-17"
  }
}

# --- 4. Bucket S3 privé de sauvegardes 3-2-1 chiffrées avec Object Lock anti-ransomware ---
resource "aws_s3_bucket" "backups_321" {
  bucket              = var.backup_bucket_name
  object_lock_enabled = true

  tags = {
    Name = "${local.name_prefix}-backups-321"
    Role = "backup-321"
  }
}

resource "aws_s3_bucket_public_access_block" "backups_321" {
  bucket                  = aws_s3_bucket.backups_321.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "backups_321" {
  bucket = aws_s3_bucket.backups_321.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "backups_321" {
  bucket = aws_s3_bucket.backups_321.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
    bucket_key_enabled = true
  }
}

resource "aws_s3_bucket_object_lock_configuration" "backups_321" {
  bucket = aws_s3_bucket.backups_321.id

  rule {
    default_retention {
      mode = "GOVERNANCE"
      days = var.backup_object_lock_days
    }
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "backups_321" {
  bucket = aws_s3_bucket.backups_321.id

  rule {
    id     = "retention-sauvegardes-321"
    status = "Enabled"

    filter {
      prefix = "nuit/"
    }

    expiration {
      days = var.backup_retention_days
    }

    noncurrent_version_expiration {
      noncurrent_days = var.backup_retention_days
    }
  }
}

# --- 5. Clé SSH et instance Cloud bootstrappée via cloud-init ---
resource "aws_key_pair" "ops" {
  key_name   = "${local.name_prefix}-ops-key"
  public_key = var.ssh_public_key
}

resource "aws_instance" "forecast" {
  ami                         = var.ami_id
  instance_type               = var.instance_type
  subnet_id                   = aws_subnet.app.id
  vpc_security_group_ids      = [aws_security_group.forecast_fw.id]
  key_name                    = aws_key_pair.ops.key_name
  associate_public_ip_address = true

  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
  }

  root_block_device {
    volume_type = "gp3"
    volume_size = var.root_volume_size_gb
    encrypted   = true
  }

  user_data = templatefile("${path.module}/cloud-init.yaml.tftpl", {
    instance_code         = var.instance_code
    domain                = var.domain
    release_tag           = var.release_tag
    api_replicas          = var.api_replicas
    backup_bucket_name    = aws_s3_bucket.backups_321.bucket
    backup_retention_days = var.backup_retention_days
    pg_device_name        = var.pg_volume_device_name
  })

  tags = {
    Name = "${local.name_prefix}-node"
  }
}

resource "aws_volume_attachment" "postgres_data" {
  device_name = var.pg_volume_device_name
  volume_id   = aws_ebs_volume.postgres_data.id
  instance_id = aws_instance.forecast.id
}
