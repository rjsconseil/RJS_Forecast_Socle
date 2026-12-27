# Variables d'entrée OpenTofu / Terraform pour RJS Forecast (zéro secret par défaut).

variable "instance_code" {
  type        = string
  description = "Code unique kebab-case de l'instance (ex. cloud-prod)."
  validation {
    condition     = can(regex("^[a-z0-9][a-z0-9-]{1,32}$", var.instance_code))
    error_message = "instance_code doit être en kebab-case (2 à 33 caractères)."
  }
}

variable "environment" {
  type        = string
  default     = "prod"
  description = "Environnement cible (staging ou prod)."
  validation {
    condition     = contains(["staging", "prod"], var.environment)
    error_message = "environment doit valoir staging ou prod."
  }
}

variable "region" {
  type        = string
  default     = "eu-west-3"
  description = "Région Cloud européenne cible (ex. eu-west-3 Paris)."
}

variable "availability_zone" {
  type        = string
  default     = "eu-west-3a"
  description = "Zone de disponibilité pour la VM et le volume PostgreSQL chiffré."
}

variable "vpc_cidr" {
  type        = string
  default     = "10.42.0.0/16"
  description = "Plage CIDR du réseau privé dédié."
}

variable "subnet_cidr" {
  type        = string
  default     = "10.42.1.0/24"
  description = "Plage CIDR du sous-réseau applicatif."
}

variable "domain" {
  type        = string
  description = "Domaine HTTPS public (ex. forecast.exemple.fr)."
}

variable "ami_id" {
  type        = string
  description = "Identifiant d'image Debian 12 ou Ubuntu 24.04 LTS pour la région."
}

variable "instance_type" {
  type        = string
  default     = "t3.medium"
  description = "Gabarit de la machine (minimum recommandé : 2 vCPU / 4 Go RAM)."
}

variable "root_volume_size_gb" {
  type        = number
  default     = 30
  description = "Taille du volume système chiffré (Go)."
}

variable "pg_volume_size_gb" {
  type        = number
  default     = 50
  description = "Taille du volume dédié chiffré pour PostgreSQL 17 (Go)."
  validation {
    condition     = var.pg_volume_size_gb >= 20
    error_message = "Le volume PostgreSQL 17 doit mesurer au moins 20 Go."
  }
}

variable "pg_volume_device_name" {
  type        = string
  default     = "/dev/xvdf"
  description = "Nom du périphérique bloc attaché pour /var/lib/postgresql."
}

variable "ssh_allowed_cidrs" {
  type        = list(string)
  default     = []
  description = "CIDRs autorisés pour SSH (port 22). Laisser vide pour n'exposer que 80/443."
}

variable "ssh_public_key" {
  type        = string
  description = "Clé SSH publique opérateur (jamais la clé privée)."
}

variable "backup_bucket_name" {
  type        = string
  description = "Nom globalement unique du bucket S3 de sauvegardes 3-2-1 chiffrées."
}

variable "backup_retention_days" {
  type        = number
  default     = 30
  description = "Durée de rétention des sauvegardes nocturnes en jours."
}

variable "backup_object_lock_days" {
  type        = number
  default     = 14
  description = "Durée minimale de verrouillage immuable S3 Object Lock (anti-ransomware)."
}

variable "release_tag" {
  type        = string
  default     = "v1.3.0"
  description = "Étiquette GitHub release à déployer."
}

variable "api_replicas" {
  type        = number
  default     = 2
  description = "Nombre d'instances API derrière site-server.mjs."
}
