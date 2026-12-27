# Socle IaC OpenTofu / Terraform — RJS Forecast (`INST-03`)

Ce dossier provisionne en une commande une infrastructure Cloud complète et durcie prête à héberger RJS Forecast (Mode `M4` Docker Compose + Caddy TLS automatique) :

- **Réseau privé dédié** (`aws_vpc`, `aws_subnet`, `aws_route_table`) ;
- **Pare-feu strict** (`aws_security_group`) exposant exclusivement `80/tcp` (ACME) et `443/tcp` (HTTPS), plus `22/tcp` restreint à `ssh_allowed_cidrs` (jamais PostgreSQL `5432`, API `3410`, ni `/metrics`) ;
- **Volume PostgreSQL 17 chiffré** (`aws_ebs_volume` `encrypted = true`, `gp3`) monté sur `/var/lib/postgresql` ;
- **Bucket S3 sauvegardes 3-2-1 chiffrées** (`AES256`, accès public totalement bloqué, versioning, cycle de vie et *Object Lock* anti-ransomware) ;
- **Bootstrap `cloud-init`** ([`cloud-init.yaml.tftpl`](./cloud-init.yaml.tftpl)) qui génère les secrets localement en `chmod 0600` (zéro secret en clair dans Terraform/Git) et démarre `deploy/docker-compose.prod.yml`.

## Utilisation avec OpenTofu (ou Terraform)

```bash
cd deploy/iac
tofu init
tofu validate

# Créer un fichier terraform.tfvars hors Git (ne jamais commiter de secrets)
tofu plan -var-file=prod.tfvars
tofu apply -var-file=prod.tfvars
```

## Réception post-déploiement

1. Créer l'enregistrement DNS `A` du domaine vers `instance_public_ip` (sortie OpenTofu).
2. Initialiser la base PostgreSQL 17 (zéro DDL au démarrage API) :
   ```bash
   docker compose -f /opt/rjs-forecast/deploy/docker-compose.prod.yml exec api npm run base:installer
   docker compose -f /opt/rjs-forecast/deploy/docker-compose.prod.yml exec api npm run base:verifier
   ```
3. Exécuter les contrôles de réception complets :
   ```bash
   node scripts/deploy-check.mjs https://<votre-domaine>
   npm run probe:uptime -- --url https://<votre-domaine> --once
   ```

## État distant recommandé

Pour une exploitation en équipe, configurer un backend distant chiffré (S3 + verrouillage d'état) via `-backend-config` afin de ne jamais stocker `terraform.tfstate` localement ni dans Git.
