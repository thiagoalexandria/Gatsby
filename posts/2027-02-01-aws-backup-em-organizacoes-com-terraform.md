---
image: /assets/img/AWS.png
title: "AWS Backup em Organizações: Cópias Cross-Account e Cross-Region com Terraform"
description: Backup na mesma conta e na mesma região não protege contra uma
  credencial comprometida nem contra a perda de uma região. Neste artigo,
  montamos com Terraform um backup centralizado para toda a organização, com
  políticas do AWS Organizations, conta de backup delegada, criptografia com KMS
  e cópias para outra conta em outra região.
date: 2027-02-01
category: aws
background: "#FF9900"
tags:
  - AWS
  - AWSBACKUP
  - AWSORGANIZATIONS
  - MULTIACCOUNT
  - KMS
  - DISASTERRECOVERY
  - TERRAFORM
  - CLOUDSECURITY
  - GOVERNANCAEMNUVEM
categories:
  - AWS
  - AWSBACKUP
  - AWSORGANIZATIONS
  - MULTIACCOUNT
  - KMS
  - DISASTERRECOVERY
  - TERRAFORM
---
Quase toda conta AWS tem algum backup. A pergunta que importa é outra: se alguém obtiver acesso de administrador à conta de produção, os backups sobrevivem? Se eles estão na mesma conta, a resposta costuma ser não. Quem consegue apagar o banco consegue apagar o snapshot.

Neste artigo, você vai aprender:

* Como separar os backups em uma conta dedicada, em outra região
* Como delegar a administração do AWS Backup para essa conta
* Como criar uma política de backup que vale para toda a organização
* Como configurar o KMS, a causa mais comum de falha em cópias entre contas
* Como impedir que os backups sejam apagados
* Como testar a cópia e a restauração

Se você ainda não tem uma estrutura de contas, comece por [Estruturando Multi-Account do Zero](https://thiagoalexandria.com.br/estruturando-multi-account-do-zero/).

## O cenário

Três contas de uma mesma organização, com IDs fictícios:

| Conta | ID | Papel |
|-------|----|-------|
| Management | `111111111111` | Habilita os serviços e delega a administração |
| Backup | `222222222222` | Guarda as cópias e gerencia as políticas |
| App-Production | `333333333333` | Roda a aplicação, em `sa-east-1` |

O fluxo de cada backup:

```
App-Production (333333333333)            Backup (222222222222)
sa-east-1                                us-east-1
┌──────────────────────────┐             ┌──────────────────────────┐
│ EBS, RDS, S3...          │             │ central-backup-vault     │
│ tag backup = "true"      │             │ KMS: central-backup      │
│        │                 │   cópia     │ Vault Lock               │
│        ▼                 │  em uma só  │ retenção: 35 a 365 dias  │
│ org-backup-vault         │────ação────▶│                          │
│ KMS: workload-data       │             │                          │
│ retenção: 14 a 35 dias   │             │                          │
└──────────────────────────┘             └──────────────────────────┘
             ▲
             │ política de backup aplicada na OU
      AWS Organizations
```

O backup local resolve o dia a dia, como restaurar algo apagado por engano. A cópia central é para o pior caso: a conta comprometida ou a região fora do ar.

Como o cofre central está em outra conta **e** em outra região, uma única cópia cobre os dois riscos.

## Antes de começar

* Organização com todos os recursos habilitados (*all features*) e o tipo de política `BACKUP_POLICY` ativo
* Uma conta criada só para backup
* Uma role que o Terraform possa assumir em cada conta, aqui chamada `TerraformExecutionRole`
* Terraform 1.5 ou superior, com o provider AWS 6.x

Para ativar o tipo de política, na conta Management:

```bash
ROOT_ID=$(aws organizations list-roots --query 'Roots[0].Id' --output text)

aws organizations enable-policy-type \
  --root-id "$ROOT_ID" \
  --policy-type BACKUP_POLICY
```

O código está dividido em quatro diretórios, cada um com o seu state, aplicados nesta ordem:

```
aws-backup-org/
├── 01-organization/       # conta Management
├── 02-backup-account/     # conta Backup, us-east-1
├── 03-workload-baseline/  # cada conta de workload, sa-east-1
└── 04-backup-policies/    # conta Backup, como administradora delegada
```

Todos usam o mesmo formato de `providers.tf`. Muda a conta assumida e a região:

```terraform
terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = "us-east-1"

  assume_role {
    role_arn = "arn:aws:iam::${var.management_account_id}:role/${var.execution_role}"
  }
}

variable "execution_role" {
  description = "Role que o Terraform assume em cada conta"
  type        = string
  default     = "TerraformExecutionRole"
}
```

| Diretório | Conta na `role_arn` | Região |
|-----------|---------------------|--------|
| `01-organization` | `var.management_account_id` | `us-east-1` |
| `02-backup-account` | `var.backup_account_id` | `us-east-1` |
| `03-workload-baseline` | `var.workload_account_id` | `sa-east-1` |
| `04-backup-policies` | `var.backup_account_id` | `us-east-1` |

## 1. Preparando a organização

**Diretório `01-organization`, arquivo `main.tf` (conta Management)**:

```terraform
variable "management_account_id" {
  type = string
}

variable "backup_account_id" {
  type = string
}

data "aws_organizations_organization" "current" {}

# Permite que o AWS Backup atue em toda a organização
resource "aws_organizations_aws_service_access" "backup" {
  service_principal = "backup.amazonaws.com"
}

# Libera cópias entre contas
resource "aws_backup_global_settings" "main" {
  global_settings = {
    "isCrossAccountBackupEnabled"     = "true"
    "isDelegatedAdministratorEnabled" = "true"
    "isMpaEnabled"                    = "false"
  }

  depends_on = [aws_organizations_aws_service_access.backup]
}

# A conta Backup passa a acompanhar os jobs de todas as contas
resource "aws_organizations_delegated_administrator" "backup" {
  account_id        = var.backup_account_id
  service_principal = "backup.amazonaws.com"

  depends_on = [aws_organizations_aws_service_access.backup]
}

# Serviços cobertos pelas políticas da organização em sa-east-1
resource "aws_backup_region_settings" "sa_east_1" {
  region = "sa-east-1"

  resource_type_opt_in_preference = {
    "Aurora"                 = true
    "CloudFormation"         = false
    "DocumentDB"             = false
    "DSQL"                   = false
    "DynamoDB"               = true
    "EBS"                    = true
    "EC2"                    = true
    "EFS"                    = true
    "FSx"                    = false
    "Neptune"                = false
    "RDS"                    = true
    "Redshift"               = false
    "Redshift Serverless"    = false
    "S3"                     = true
    "SAP HANA on Amazon EC2" = false
    "Storage Gateway"        = false
    "VirtualMachine"         = false
  }
}
```

Dois detalhes evitam dor de cabeça:

* Se a sua organização já é gerenciada pelo recurso `aws_organizations_organization`, não use o `aws_organizations_aws_service_access`. Os dois disputam a mesma configuração. Inclua `backup.amazonaws.com` na lista `aws_service_access_principals` do recurso existente.
* Nos planos criados por políticas da organização, valem as opções de serviço da conta Management, e não as da conta de workload. Um tipo de recurso desligado aqui fica de fora, sem aviso.

### Delegando as políticas

Registrar a conta Backup como administradora delegada permite acompanhar os jobs de toda a organização. Para criar e anexar políticas de backup, ela precisa também de uma política de delegação no Organizations.

**Arquivo `delegation.tf`**:

```terraform
locals {
  org_id      = data.aws_organizations_organization.current.id
  org_arn     = "arn:aws:organizations::${var.management_account_id}"
  backup_root = "arn:aws:iam::${var.backup_account_id}:root"

  only_backup_policies = {
    StringLikeIfExists = {
      "organizations:PolicyType" = "BACKUP_POLICY"
    }
  }
}

resource "aws_organizations_resource_policy" "backup_delegation" {
  content = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "ReadOrganization"
        Effect    = "Allow"
        Principal = { AWS = local.backup_root }
        Action = [
          "organizations:DescribeOrganization",
          "organizations:DescribeOrganizationalUnit",
          "organizations:DescribeAccount",
          "organizations:ListRoots",
          "organizations:ListOrganizationalUnitsForParent",
          "organizations:ListParents",
          "organizations:ListChildren",
          "organizations:ListAccounts",
          "organizations:ListAccountsForParent",
          "organizations:ListTagsForResource"
        ]
        Resource = "*"
      },
      {
        Sid       = "ReadBackupPolicies"
        Effect    = "Allow"
        Principal = { AWS = local.backup_root }
        Action = [
          "organizations:DescribePolicy",
          "organizations:DescribeEffectivePolicy",
          "organizations:ListPolicies",
          "organizations:ListPoliciesForTarget",
          "organizations:ListTargetsForPolicy"
        ]
        Resource  = "*"
        Condition = local.only_backup_policies
      },
      {
        Sid       = "ManageBackupPolicies"
        Effect    = "Allow"
        Principal = { AWS = local.backup_root }
        Action = [
          "organizations:CreatePolicy",
          "organizations:UpdatePolicy",
          "organizations:DeletePolicy",
          "organizations:AttachPolicy",
          "organizations:DetachPolicy"
        ]
        Resource = [
          "${local.org_arn}:root/${local.org_id}/*",
          "${local.org_arn}:ou/${local.org_id}/*",
          "${local.org_arn}:account/${local.org_id}/*",
          "${local.org_arn}:policy/${local.org_id}/backup_policy/*"
        ]
        Condition = local.only_backup_policies
      }
    ]
  })
}
```

A condição por `organizations:PolicyType` é o que limita a delegação. Sem ela, a conta Backup poderia mexer em outros tipos de política, como as SCPs.

## 2. O cofre central

**Diretório `02-backup-account`, arquivo `main.tf` (conta Backup, us-east-1)**:

```terraform
variable "backup_account_id" {
  type = string
}

variable "organization_id" {
  description = "ID da organização, no formato o-xxxxxxxxxx"
  type        = string
}

# Chave que criptografa as cópias no destino
resource "aws_kms_key" "central_backup" {
  description             = "Cofre central de backup"
  enable_key_rotation     = true
  deletion_window_in_days = 30

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "AccountAdministration"
      Effect    = "Allow"
      Principal = { AWS = "arn:aws:iam::${var.backup_account_id}:root" }
      Action    = "kms:*"
      Resource  = "*"
    }]
  })

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_kms_alias" "central_backup" {
  name          = "alias/central-backup"
  target_key_id = aws_kms_key.central_backup.key_id
}

resource "aws_backup_vault" "central" {
  name        = "central-backup-vault"
  kms_key_arn = aws_kms_key.central_backup.arn

  lifecycle {
    prevent_destroy = true
  }
}

# Qualquer conta da organização pode copiar para cá, e só copiar
resource "aws_backup_vault_policy" "central" {
  backup_vault_name = aws_backup_vault.central.name

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "AllowCopyFromOrganization"
      Effect    = "Allow"
      Principal = "*"
      Action    = "backup:CopyIntoBackupVault"
      Resource  = "*"
      Condition = {
        StringEquals = {
          "aws:PrincipalOrgID" = var.organization_id
        }
      }
    }]
  })
}

# Sem changeable_for_days, a trava fica em modo governança
resource "aws_backup_vault_lock_configuration" "central" {
  backup_vault_name  = aws_backup_vault.central.name
  min_retention_days = 30
  max_retention_days = 400
}

output "central_vault_arn" {
  value = aws_backup_vault.central.arn
}
```

A política do cofre usa `aws:PrincipalOrgID`, então uma conta nova da organização já pode copiar sem mudança nenhuma aqui. Ela libera apenas `CopyIntoBackupVault`: quem copia não consegue ler nem apagar o que está lá.

### Vault Lock: governança ou conformidade

O Vault Lock recusa qualquer backup com retenção fora da faixa definida e protege os existentes contra exclusão antecipada. Ele tem dois modos:

| | Governança | Conformidade |
|---|------------|--------------|
| Como ativar | Sem `changeable_for_days` | Com `changeable_for_days` (mínimo de 3) |
| Quem pode remover | Quem tiver a permissão no IAM | Ninguém, nem a AWS, depois do prazo |
| Quando usar | Testes e ajustes iniciais | Proteção contra ransomware e exigência regulatória |

**Comece por governança.** Em conformidade, depois do prazo de carência, um erro na retenção não tem volta: você paga pelo armazenamento até o último backup expirar. Só mude quando a cópia, a restauração e os custos estiverem validados.

## 3. A base em cada conta

A política da organização não cria nada nas contas. O cofre, a chave e a role precisam existir antes, com os mesmos nomes em todas.

**Diretório `03-workload-baseline`, arquivo `main.tf` (conta App-Production, sa-east-1)**:

```terraform
variable "workload_account_id" {
  type = string
}

variable "backup_account_id" {
  type = string
}

# Chave usada pelos recursos e pelo cofre local
resource "aws_kms_key" "data" {
  description             = "Dados e backups da conta de workload"
  enable_key_rotation     = true
  deletion_window_in_days = 30

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "AccountAdministration"
        Effect    = "Allow"
        Principal = { AWS = "arn:aws:iam::${var.workload_account_id}:root" }
        Action    = "kms:*"
        Resource  = "*"
      },
      {
        Sid       = "AllowBackupAccountToReadCopies"
        Effect    = "Allow"
        Principal = { AWS = "arn:aws:iam::${var.backup_account_id}:root" }
        Action = [
          "kms:Decrypt",
          "kms:DescribeKey",
          "kms:Encrypt",
          "kms:GenerateDataKey*",
          "kms:ReEncrypt*"
        ]
        Resource = "*"
      },
      {
        Sid       = "AllowBackupAccountToCreateGrants"
        Effect    = "Allow"
        Principal = { AWS = "arn:aws:iam::${var.backup_account_id}:root" }
        Action    = "kms:CreateGrant"
        Resource  = "*"
        Condition = {
          Bool = { "kms:GrantIsForAWSResource" = "true" }
        }
      }
    ]
  })

  tags = {
    Purpose = "backup"
  }
}

resource "aws_kms_alias" "data" {
  name          = "alias/workload-data"
  target_key_id = aws_kms_key.data.key_id
}

# Mesmo nome em todas as contas: a política da organização depende disso
resource "aws_backup_vault" "local" {
  name        = "org-backup-vault"
  kms_key_arn = aws_kms_key.data.arn
}

resource "aws_iam_role" "backup" {
  name = "OrgBackupRole"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "backup.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "backup" {
  for_each = toset([
    "arn:aws:iam::aws:policy/service-role/AWSBackupServiceRolePolicyForBackup",
    "arn:aws:iam::aws:policy/service-role/AWSBackupServiceRolePolicyForRestores",
    "arn:aws:iam::aws:policy/AWSBackupServiceRolePolicyForS3Backup",
    "arn:aws:iam::aws:policy/AWSBackupServiceRolePolicyForS3Restore"
  ])

  role       = aws_iam_role.backup.name
  policy_arn = each.value
}
```

Em uma organização com muitas contas, não rode isso à mão. Coloque este módulo nas customizações globais do [Account Factory for Terraform](https://thiagoalexandria.com.br/account-factory-for-terraform-a-chave-para-o-provisionamento-escalavel-de-contas-aws/), e toda conta já nasce pronta para o backup.

### Entendendo o KMS

Essa é a parte que mais quebra. Três regras explicam quase todas as falhas:

1. **A cópia é recriptografada com a chave do cofre de destino.** Para isso, a conta de destino precisa ler o backup com a chave de origem. Daí os dois blocos que liberam a conta Backup na política da chave.

2. **A chave que importa depende do serviço.** Em EBS, EC2, RDS e Aurora, o backup usa a mesma chave do recurso, e não a do cofre. Em S3, EFS e DynamoDB com os recursos avançados do AWS Backup, usa a do cofre.

3. **Chaves gerenciadas pela AWS não atravessam contas.** Um volume criptografado com `aws/ebs` ou um banco com `aws/rds` não pode ser copiado para outra conta, porque a política dessas chaves não pode ser alterada.

A terceira regra costuma aparecer em ambientes antigos. A saída é migrar o recurso para uma chave própria: no EBS, criando um volume novo a partir de uma cópia do snapshot com a nova chave; no RDS, restaurando de um snapshot copiado da mesma forma. Planeje a troca, porque ela exige janela.

Para achar os volumes que ainda não usam a sua chave:

```bash
KEY_ARN=$(aws kms describe-key \
  --key-id alias/workload-data \
  --region sa-east-1 \
  --query 'KeyMetadata.Arn' --output text)

aws ec2 describe-volumes \
  --region sa-east-1 \
  --query "Volumes[?KmsKeyId!='${KEY_ARN}'].[VolumeId,Encrypted,KmsKeyId]" \
  --output table
```

### Um recurso para testar

**Arquivo `lab.tf`**:

```terraform
# Volume de teste: a tag é o que o inclui no plano
resource "aws_ebs_volume" "lab" {
  availability_zone = "sa-east-1a"
  size              = 1
  type              = "gp3"
  encrypted         = true
  kms_key_id        = aws_kms_key.data.arn

  tags = {
    Name   = "backup-lab"
    backup = "true"
  }
}

output "lab_volume_arn" {
  value = aws_ebs_volume.lab.arn
}
```

## 4. A política de backup

Agora a conta Backup, já delegada, define o que vale para todos.

**Diretório `04-backup-policies`, arquivo `main.tf` (conta Backup)**:

```terraform
variable "backup_account_id" {
  type = string
}

variable "target_ou_id" {
  description = "OU que recebe a política, no formato ou-xxxx-xxxxxxxx"
  type        = string
}

locals {
  central_vault_arn = "arn:aws:backup:us-east-1:${var.backup_account_id}:backup-vault:central-backup-vault"

  # Retenção em dias, no cofre local e na cópia central
  rules = {
    daily = {
      schedule = "cron(0 5 ? * * *)" # todo dia às 02:00 de Brasília
      local    = "14"
      copy     = "35"
    }
    monthly = {
      schedule = "cron(0 6 1 * ? *)" # dia 1º às 03:00 de Brasília
      local    = "35"
      copy     = "365"
    }
  }
}

resource "aws_organizations_policy" "backup" {
  name        = "org-backup-baseline"
  description = "Backup local em sa-east-1 com cópia para a conta central em us-east-1"
  type        = "BACKUP_POLICY"

  content = jsonencode({
    plans = {
      org-baseline = {
        regions = {
          "@@assign" = ["sa-east-1"]
        }

        rules = {
          for name, rule in local.rules : name => {
            schedule_expression            = { "@@assign" = rule.schedule }
            start_backup_window_minutes    = { "@@assign" = "60" }
            complete_backup_window_minutes = { "@@assign" = "720" }
            target_backup_vault_name       = { "@@assign" = "org-backup-vault" }

            lifecycle = {
              delete_after_days = { "@@assign" = rule.local }
            }

            copy_actions = {
              (local.central_vault_arn) = {
                target_backup_vault_arn = { "@@assign" = local.central_vault_arn }

                lifecycle = {
                  delete_after_days = { "@@assign" = rule.copy }
                }
              }
            }
          }
        }

        selections = {
          tags = {
            tagged-resources = {
              iam_role_arn = { "@@assign" = "arn:aws:iam::$account:role/OrgBackupRole" }
              tag_key      = { "@@assign" = "backup" }
              tag_value    = { "@@assign" = ["true"] }
            }
          }
        }
      }
    }
  })
}

resource "aws_organizations_policy_attachment" "backup" {
  policy_id = aws_organizations_policy.backup.id
  target_id = var.target_ou_id
}
```

Alguns pontos da sintaxe:

* **`@@assign`** define o valor. As políticas são herdadas pela árvore de OUs e combinadas em uma política efetiva por conta.
* **`$account`** é trocado pelo ID da conta que recebe a política. O Terraform não interpreta esse formato, porque a interpolação dele exige chaves.
* **Os números são textos**, como `"35"`. É o formato esperado pelo Organizations.
* **O ARN do cofre de destino aparece duas vezes**, como chave do bloco e como valor. É assim mesmo.

A retenção da cópia, de 35 a 365 dias, está dentro da faixa do Vault Lock, de 30 a 400. Se você baixar a cópia diária para 7 dias, o backup local continua funcionando e só a cópia falha. É um erro fácil de não perceber.

Aplique primeiro em uma OU de teste. Depois de validar, troque o `target_ou_id`.

## 5. Protegendo os backups na origem

O cofre central já está fora do alcance da conta de workload. Uma SCP protege também o cofre local e a chave.

**Diretório `01-organization`, arquivo `scp.tf` (conta Management)**:

```terraform
variable "workloads_ou_id" {
  type = string
}

resource "aws_organizations_policy" "protect_backups" {
  name        = "ProtectBackups"
  description = "Impede que a conta de workload apague ou enfraqueça os backups"
  type        = "SERVICE_CONTROL_POLICY"

  content = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "ProtectRecoveryPoints"
        Effect = "Deny"
        Action = [
          "backup:DeleteBackupVault",
          "backup:DeleteRecoveryPoint",
          "backup:DisassociateRecoveryPoint",
          "backup:PutBackupVaultAccessPolicy",
          "backup:UpdateRecoveryPointLifecycle"
        ]
        Resource = "*"
        Condition = {
          ArnNotLike = {
            "aws:PrincipalArn" = "arn:aws:iam::*:role/TerraformExecutionRole"
          }
        }
      },
      {
        Sid    = "ProtectBackupKeys"
        Effect = "Deny"
        Action = [
          "kms:DisableKey",
          "kms:PutKeyPolicy",
          "kms:ScheduleKeyDeletion"
        ]
        Resource = "*"
        Condition = {
          StringEquals = { "aws:ResourceTag/Purpose" = "backup" }
          ArnNotLike   = { "aws:PrincipalArn" = "arn:aws:iam::*:role/TerraformExecutionRole" }
        }
      }
    ]
  })
}

resource "aws_organizations_policy_attachment" "protect_backups" {
  policy_id = aws_organizations_policy.protect_backups.id
  target_id = var.workloads_ou_id
}
```

A exclusão automática por retenção continua funcionando, porque quem a executa é o próprio AWS Backup.

## Aplicando

```bash
export TF_VAR_management_account_id=111111111111
export TF_VAR_backup_account_id=222222222222
export TF_VAR_workload_account_id=333333333333
export TF_VAR_organization_id=o-exemplo12345
export TF_VAR_workloads_ou_id=ou-abcd-11111111
export TF_VAR_target_ou_id=ou-abcd-22222222

for dir in 01-organization 02-backup-account 03-workload-baseline 04-backup-policies; do
  terraform -chdir="$dir" init
  terraform -chdir="$dir" plan -out=tfplan
done
```

Revise cada plano e aplique na ordem, um por vez:

```bash
terraform -chdir=01-organization apply tfplan
```

## Testando de ponta a ponta

Não espere a madrugada para descobrir se funciona. Os comandos abaixo usam três perfis da AWS CLI: `app-production`, `backup` e `management`.

### 1. A política chegou na conta?

```bash
aws organizations describe-effective-policy \
  --policy-type BACKUP_POLICY \
  --target-id 333333333333 \
  --query 'EffectivePolicy.PolicyContent' \
  --output text \
  --profile backup
```

O plano `org-baseline` deve estar listado. Confira também se ele apareceu na conta de workload, o que pode levar alguns minutos:

```bash
aws backup list-backup-plans \
  --region sa-east-1 \
  --profile app-production
```

### 2. O backup local funciona?

```bash
VOLUME_ARN=$(terraform -chdir=03-workload-baseline output -raw lab_volume_arn)

BACKUP_JOB_ID=$(aws backup start-backup-job \
  --backup-vault-name org-backup-vault \
  --resource-arn "$VOLUME_ARN" \
  --iam-role-arn arn:aws:iam::333333333333:role/OrgBackupRole \
  --lifecycle DeleteAfterDays=14 \
  --region sa-east-1 \
  --profile app-production \
  --query BackupJobId --output text)

aws backup describe-backup-job \
  --backup-job-id "$BACKUP_JOB_ID" \
  --region sa-east-1 \
  --profile app-production \
  --query '[State,StatusMessage,RecoveryPointArn]'
```

### 3. A cópia atravessa conta e região?

Com o backup em `COMPLETED`, use o `RecoveryPointArn` da resposta anterior:

```bash
COPY_JOB_ID=$(aws backup start-copy-job \
  --recovery-point-arn "$RECOVERY_POINT_ARN" \
  --source-backup-vault-name org-backup-vault \
  --destination-backup-vault-arn arn:aws:backup:us-east-1:222222222222:backup-vault:central-backup-vault \
  --iam-role-arn arn:aws:iam::333333333333:role/OrgBackupRole \
  --lifecycle DeleteAfterDays=35 \
  --region sa-east-1 \
  --profile app-production \
  --query CopyJobId --output text)

aws backup describe-copy-job \
  --copy-job-id "$COPY_JOB_ID" \
  --region sa-east-1 \
  --profile app-production \
  --query 'CopyJob.[State,StatusMessage]'
```

Confirme do outro lado, na conta Backup:

```bash
aws backup list-recovery-points-by-backup-vault \
  --backup-vault-name central-backup-vault \
  --region us-east-1 \
  --profile backup \
  --query 'RecoveryPoints[].[RecoveryPointArn,ResourceType,Status,CreationDate]' \
  --output table
```

### 4. Dá para restaurar?

Backup sem restauração testada é só uma esperança. Faça o teste na própria conta Backup ou, melhor, em uma conta de recuperação separada:

```bash
aws backup get-recovery-point-restore-metadata \
  --backup-vault-name central-backup-vault \
  --recovery-point-arn "$CENTRAL_RECOVERY_POINT_ARN" \
  --region us-east-1 \
  --profile backup
```

Essa resposta traz os metadados para o `start-restore-job`. Ajuste o que depende da região, como a zona de disponibilidade, e informe uma role de restauração que exista na conta.

Para trazer os dados de volta à produção, copie o backup no sentido inverso. Para isso, o cofre de destino precisa de uma política que aceite a cópia, e a chave `central-backup` precisa liberar a conta que vai receber. Deixe esse caminho documentado e testado antes de precisar dele.

Depois do primeiro teste manual, use o *restore testing* do AWS Backup para repetir a restauração de forma agendada.

## Quando a cópia falha

| Sintoma | Causa provável | O que fazer |
|---------|----------------|-------------|
| Erro de acesso citando o cofre de destino | Falta `CopyIntoBackupVault` ou a conta está fora da organização | Revisar a política do cofre central |
| Erro citando a chave padrão do serviço | Recurso criptografado com `aws/ebs`, `aws/rds` ou similar | Migrar o recurso para uma chave própria |
| Erro de acesso ao KMS | A chave de origem não libera a conta Backup | Revisar os blocos `AllowBackupAccount...` |
| Cópia recusada pela retenção | Retenção fora da faixa do Vault Lock | Ajustar a política ou a trava |
| Nada acontece | Recurso sem a tag, serviço desligado nas opções ou cofre com outro nome | Conferir a política efetiva e a base da conta |

Como administradora delegada, a conta Backup enxerga as falhas de toda a organização:

```bash
aws backup list-copy-jobs \
  --by-account-id "*" \
  --by-state FAILED \
  --region sa-east-1 \
  --profile backup
```

A consulta manual serve para investigar. Para saber na hora, crie uma regra no EventBridge para os eventos de cópia com falha e envie para o canal do time.

## Limites que valem conhecer

* **Nem todo recurso copia em uma ação só.** RDS, Aurora, EBS e S3 suportam a cópia para outra conta e outra região. Clusters RDS Multi-AZ não suportam cópia. Confira a [tabela de recursos](https://docs.aws.amazon.com/aws-backup/latest/devguide/backup-feature-availability.html) antes de contar com um serviço.
* **DynamoDB precisa dos recursos avançados do AWS Backup** ativados para aceitar cópias.
* **A cópia perde a recuperação pontual.** Um backup contínuo vira um snapshot no destino. O PITR vale só na origem.
* **Backup em armazenamento frio não é copiado entre contas.** Copie antes de mover.

## Custos

Três componentes formam a conta:

1. **Armazenamento local**, cobrado na conta de workload
2. **Armazenamento da cópia**, cobrado na conta Backup
3. **Transferência entre regiões**, por GB copiado

A primeira cópia é completa. Nas seguintes, serviços como EBS e RDS enviam o que mudou, enquanto outros, como o Aurora, copiam tudo de novo a cada vez. Em bancos Aurora grandes, a cópia diária pode pesar mais do que o armazenamento: avalie uma frequência menor.

Estime com os valores atuais da [página de preços](https://aws.amazon.com/backup/pricing/), usando a taxa de mudança diária dos seus dados, e não só o tamanho total.

## Checklist

- [ ] Tipo de política `BACKUP_POLICY` ativo na organização
- [ ] Cópia entre contas habilitada na conta Management
- [ ] Conta Backup registrada como administradora delegada
- [ ] Delegação de políticas limitada a `BACKUP_POLICY`
- [ ] Cofre central com chave própria, política e Vault Lock
- [ ] Cofre, chave e role com os mesmos nomes em todas as contas
- [ ] Recursos criptografados com chave própria, e não com `aws/*`
- [ ] Política testada em uma OU pequena antes de expandir
- [ ] Cópia conferida na conta Backup
- [ ] Restauração testada e com tempo medido
- [ ] Alerta para cópias com falha

## Conclusão

O ganho desta arquitetura não está no AWS Backup em si, e sim na separação. Quem opera a aplicação não alcança a cópia, e a cópia não depende da região da aplicação.

Os pontos para levar:

1. **Uma cópia, dois riscos**: outra conta e outra região na mesma ação
2. **KMS primeiro**: a chave do recurso decide se a cópia é possível
3. **Política na OU, base na conta**: a política só funciona onde o cofre e a role já existem
4. **Trava com calma**: governança até validar, conformidade depois
5. **Restaurar é o teste**: o resto é configuração

Comece com uma conta e um volume de teste. Quando a restauração funcionar a partir da conta Backup, expandir é só mudar a OU.
