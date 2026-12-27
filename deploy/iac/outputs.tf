# Sorties OpenTofu / Terraform pour RJS Forecast.

output "private_vpc_id" {
  description = "Identifiant du réseau privé dédié (VPC)."
  value       = aws_vpc.private_net.id
}

output "security_group_id" {
  description = "Identifiant du pare-feu 80/443."
  value       = aws_security_group.forecast_fw.id
}

output "instance_public_ip" {
  description = "Adresse IP publique à pointer dans l'enregistrement DNS A du domaine."
  value       = aws_instance.forecast.public_ip
}

output "postgres_volume_id" {
  description = "Identifiant du volume chiffré dédié à PostgreSQL 17."
  value       = aws_ebs_volume.postgres_data.id
}

output "backup_bucket_name" {
  description = "Bucket S3 chiffré (Object Lock actif) pour les sauvegardes 3-2-1."
  value       = aws_s3_bucket.backups_321.bucket
}

output "public_url" {
  description = "Adresse HTTPS publique cible de RJS Forecast."
  value       = "https://${var.domain}"
}

output "deploy_check_command" {
  description = "Commande de réception finale à exécuter après propagation DNS."
  value       = "node scripts/deploy-check.mjs https://${var.domain}"
}
