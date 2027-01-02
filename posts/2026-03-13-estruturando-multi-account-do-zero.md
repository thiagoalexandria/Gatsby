---
image: /assets/img/AWS.png
title: Estruturando Multi-Account do Zero
description: Estruturar um ambiente multi-account na AWS é um passo fundamental
  para garantir governança, segurança e escalabilidade desde o início da jornada
  em nuvem. Neste artigo, você vai aprender como planejar e organizar uma
  arquitetura multi-conta do zero, utilizando boas práticas, definição de
  unidades organizacionais, políticas de acesso e estratégias de segregação de
  ambientes para criar uma base sólida, segura e preparada para crescimento
  sustentável.
date: 2027-01-11
category: aws
background: "#FF9900"
tags:
  - AWS
  - MULTIACCOUNT
  - AWSORGANIZATIONS
  - CLOUDCOMPUTING
  - GOVERNANCAEMNUVEM
  - CLOUDSECURITY
  - ARQUITETURACLOUD
  - INFRAESTRUTURAEMNUVEM
  - LANDINGZONE
  - FINOPS
  - SEGURANCAEMNUVEM
  - ORGANIZACAOAWS
  - AMBIENTEDEMULTICONTAS
categories:
  - AWS
  - MULTIACCOUNT
  - AWSORGANIZATIONS
  - CLOUDCOMPUTING
  - GOVERNANCAEMNUVEM
  - CLOUDSECURITY
  - ARQUITETURACLOUD
  - INFRAESTRUTURAEMNUVEM
  - LANDINGZONE
  - FINOPS
  - SEGURANCAEMNUVEM
  - ORGANIZACAOAWS
  - AMBIENTEDEMULTICONTAS
---
Adotar uma estratégia multi-account na AWS não é apenas uma recomendação de boas práticas: é uma decisão estratégica que impacta diretamente a segurança, a governança e o controle financeiro da organização.

Com o apoio do AWS Organizations, é possível estruturar contas separadas por ambiente, equipe ou domínio de negócio, aplicando políticas centralizadas e garantindo isolamento adequado de recursos. Hoje, vamos explorar como estruturar esse modelo desde o zero, evitando erros comuns e preparando sua arquitetura para escalar com eficiência.

Neste artigo, você vai aprender:

* Por que multi-account é essencial para ambientes corporativos
* Como habilitar e configurar AWS Organizations
* Estrutura de Organization Units (OUs) e quando usar cada uma
* Quando faz sentido criar contas separadas
* Como configurar contas delegadas para serviços centralizados
* Implementação de rede centralizada com Transit Gateway
* Gerenciamento de acessos com AWS IAM Identity Center
* Service Control Policies (SCPs) para governança
* Automação com AWS Control Tower e Account Factory

No final, você terá uma arquitetura de referência para adaptar à sua organização.

## Por que multi-account?

Muitas organizações começam com uma única conta AWS e, conforme crescem, enfrentam problemas de:

* **Isolamento de segurança**: Um incidente em desenvolvimento pode afetar produção
* **Controle de custos**: Difícil separar gastos por projeto ou equipe
* **Limites de serviço**: Service quotas compartilhados entre todos os ambientes
* **Compliance**: Requisitos regulatórios exigem segregação de dados
* **Blast radius**: Um erro pode impactar toda a organização

### Benefícios do multi-account

1. **Isolamento de segurança**
   * Cada conta tem seu próprio conjunto de credenciais
   * O comprometimento de uma conta tem alcance limitado
   * Políticas de segurança específicas por ambiente

2. **Controle financeiro**
   * Custos separados por conta/projeto/equipe
   * Budgets e alertas específicos
   * Chargeback simplificado

3. **Limites independentes**
   * Service quotas por conta
   * Mais recursos disponíveis no total
   * Menos contenção entre ambientes

4. **Governança centralizada**
   * Políticas aplicadas via AWS Organizations
   * Auditoria e compliance simplificados
   * Controle de acesso unificado

5. **Flexibilidade operacional**
   * Times autônomos dentro de guardrails
   * Experimentação segura em contas sandbox
   * Ambientes isolados para testes


## Arquitetura de referência

Vamos construir uma estrutura multi-account completa seguindo as melhores práticas da AWS.

### Estrutura de Organization Units (OUs)

```
Root
├── Security OU
│   ├── Security Tooling Account (GuardDuty, Security Hub, Config)
│   └── Log Archive Account (buckets de logs)
├── Infrastructure OU
│   ├── Network Account (Transit Gateway, VPCs compartilhadas)
│   ├── Shared Services Account (DNS, Active Directory, ferramentas)
│   └── Backup Account (AWS Backup centralizado)
├── Workloads OU
│   ├── Production OU
│   │   ├── App-A Production
│   │   └── App-B Production
│   ├── Non-Production OU
│   │   ├── Development
│   │   ├── Staging
│   │   └── QA
│   └── Sandbox OU
│       ├── Sandbox-Team-A
│       └── Sandbox-Team-B
├── Suspended OU
│   └── (Contas desativadas temporariamente)
└── Management Account (raiz da organização, não usar para workloads)
```

Se você usar o Control Tower, ele cria duas contas de segurança com nomes próprios: "Log Archive", que é a mesma daqui, e "Audit", que faz o papel da Security Tooling.

### Quando criar contas separadas

| Cenário | Criar conta separada? | Motivo |
|---------|----------------------|--------|
| Ambiente de produção | ✅ Sim | Isolamento crítico |
| Ambiente de desenvolvimento | ✅ Sim | Evitar impacto em produção |
| Cada aplicação | ⚠️ Depende | Se aplicações são independentes |
| Cada equipe | ⚠️ Depende | Se equipes são autônomas |
| Cada cliente (SaaS) | ✅ Sim | Isolamento de dados |
| Sandbox/experimentação | ✅ Sim | Liberdade sem riscos |
| Backup e recuperação | ✅ Sim | Cópias fora do alcance de um incidente em produção |
| Logs e auditoria | ✅ Sim | Proteção contra adulteração |

**Regra geral**: Crie contas separadas quando precisar de isolamento de segurança, controle de custos independente ou limites de serviço dedicados.


## Hands-on: Implementando a estrutura

### Pré-requisitos

* Conta AWS (será a Management Account)
* Acesso root ou permissões administrativas
* E-mails únicos para cada conta (use aliases: email+dev@company.com)
* Terraform 1.5 ou superior, com o provider AWS 6.x

**Antes de começar**: se você pretende usar o Control Tower, habilite-o primeiro. Ele mesmo cria as contas de segurança, o CloudTrail organizacional, o AWS Config e o Identity Center. Nesse caso, use as seções de código abaixo para entender as peças e complementar o que ele não cobre, e não para criar tudo de novo.

Cada bloco de Terraform indica em que conta ele roda. Na prática, cada conta tem o seu próprio diretório e state.

### 1. Habilitando AWS Organizations

**Via Console AWS**:

1. Acesse o serviço AWS Organizations
2. Clique em "Create organization"
3. Escolha "Enable all features" (não apenas consolidated billing)
4. Confirme via e-mail

**Via AWS CLI**:

```bash
# Criar organização
aws organizations create-organization --feature-set ALL

# Verificar status
aws organizations describe-organization
```

**Via Terraform**:

```terraform
# organizations.tf (conta Management)

provider "aws" {
  region = "us-east-1"
}

resource "aws_organizations_organization" "main" {
  feature_set = "ALL"

  aws_service_access_principals = [
    "cloudtrail.amazonaws.com",
    "config.amazonaws.com",
    "config-multiaccountsetup.amazonaws.com",
    "guardduty.amazonaws.com",
    "securityhub.amazonaws.com",
    "sso.amazonaws.com",
    "ram.amazonaws.com"
  ]

  enabled_policy_types = [
    "SERVICE_CONTROL_POLICY",
    "TAG_POLICY",
    "BACKUP_POLICY"
  ]
}

# Permite compartilhar recursos com a organização pelo RAM
resource "aws_ram_sharing_with_organization" "main" {}
```


### 2. Criando Organization Units

**Via Terraform**:

```terraform
# OUs principais
resource "aws_organizations_organizational_unit" "security" {
  name      = "Security"
  parent_id = aws_organizations_organization.main.roots[0].id
}

resource "aws_organizations_organizational_unit" "infrastructure" {
  name      = "Infrastructure"
  parent_id = aws_organizations_organization.main.roots[0].id
}

resource "aws_organizations_organizational_unit" "workloads" {
  name      = "Workloads"
  parent_id = aws_organizations_organization.main.roots[0].id
}

resource "aws_organizations_organizational_unit" "suspended" {
  name      = "Suspended"
  parent_id = aws_organizations_organization.main.roots[0].id
}

# OUs aninhadas em Workloads
resource "aws_organizations_organizational_unit" "production" {
  name      = "Production"
  parent_id = aws_organizations_organizational_unit.workloads.id
}

resource "aws_organizations_organizational_unit" "non_production" {
  name      = "Non-Production"
  parent_id = aws_organizations_organizational_unit.workloads.id
}

resource "aws_organizations_organizational_unit" "sandbox" {
  name      = "Sandbox"
  parent_id = aws_organizations_organizational_unit.workloads.id
}
```

**Via AWS CLI**:

```bash
# Obter ID da root
ROOT_ID=$(aws organizations list-roots --query 'Roots[0].Id' --output text)

# Criar OUs
aws organizations create-organizational-unit \
  --parent-id $ROOT_ID \
  --name Security

aws organizations create-organizational-unit \
  --parent-id $ROOT_ID \
  --name Infrastructure

aws organizations create-organizational-unit \
  --parent-id $ROOT_ID \
  --name Workloads
```


### 3. Criando contas de forma escalável

Dá para criar contas com o recurso `aws_organizations_account` do Terraform, mas ele só cria a conta: o baseline fica por sua conta. Para ambientes corporativos, prefira o **Account Factory for Terraform (AFT)**, que oferece:

* Provisionamento padronizado e automatizado
* Customizações aplicadas automaticamente em novas contas
* Baseline de segurança consistente
* Versionamento e auditoria de mudanças
* Integração com pipelines de CI/CD

Para entender como implementar AFT corretamente, leia o artigo completo:
👉 [Account Factory for Terraform: A Chave para o Provisionamento Escalável de Contas AWS](https://thiagoalexandria.com.br/account-factory-for-terraform-a-chave-para-o-provisionamento-escalavel-de-contas-aws/)

### Criação manual (apenas para setup inicial)

Para as primeiras contas (Security Tooling, Log Archive, Network), você pode criar manualmente:

**Via Console AWS**:

1. Acesse AWS Organizations
2. Clique em "Add an AWS account" → "Create an AWS account"
3. Preencha:
   - Account name: Security-Tooling
   - Email: aws-security-tooling@company.com
   - IAM role name: OrganizationAccountAccessRole
4. Clique em "Create AWS account"
5. Mova a conta para a OU correta

**Via AWS CLI**:

```bash
# Criar conta de Security Tooling
aws organizations create-account \
  --email aws-security-tooling@company.com \
  --account-name "Security-Tooling" \
  --role-name OrganizationAccountAccessRole

# A criação é assíncrona: aguarde a conta aparecer como ACTIVE
# Obter ID da conta criada
ACCOUNT_ID=$(aws organizations list-accounts \
  --query 'Accounts[?Name==`Security-Tooling`].Id' \
  --output text)

# Mover para OU Security
SECURITY_OU_ID=$(aws organizations list-organizational-units-for-parent \
  --parent-id $ROOT_ID \
  --query 'OrganizationalUnits[?Name==`Security`].Id' \
  --output text)

aws organizations move-account \
  --account-id $ACCOUNT_ID \
  --source-parent-id $ROOT_ID \
  --destination-parent-id $SECURITY_OU_ID
```

### Contas essenciais para começar

Crie estas contas primeiro (manualmente ou via AFT):

1. **Security-Tooling**: GuardDuty, Security Hub, agregação do AWS Config
2. **Log-Archive**: Buckets com os logs de todas as contas
3. **Network**: Transit Gateway, VPCs compartilhadas
4. **Shared-Services**: DNS, Active Directory, ferramentas comuns

Depois de configurar AFT, use-o para criar todas as outras contas (Production, Development, Sandbox, etc.)

Os próximos blocos usam os IDs dessas contas em uma variável:

```terraform
# variables.tf (conta Management)
variable "account_ids" {
  description = "IDs das contas criadas, por nome"
  type        = map(string)
  # Exemplo: { security_tooling = "111111111111", production = "222222222222" }
}
```

### 4. Service Control Policies (SCPs)

SCPs são políticas que definem o máximo de permissões que podem ser concedidas em uma conta ou OU. Elas não concedem acesso: só limitam o que o IAM de cada conta pode permitir. Também não valem para a Management Account, mais um motivo para não rodar nada nela.

**Teste antes**: uma SCP errada derruba serviços em todas as contas da OU. Aplique primeiro em uma OU de teste com uma conta só, observe o CloudTrail por alguns dias e depois avance para Sandbox, Non-Production e Production.

**SCP: Bloquear o usuário root**

```terraform
resource "aws_organizations_policy" "deny_root_user" {
  name        = "DenyRootUser"
  description = "Deny all actions by root user"
  type        = "SERVICE_CONTROL_POLICY"

  content = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Deny"
      Action   = "*"
      Resource = "*"
      Condition = {
        StringLike = {
          "aws:PrincipalArn" = "arn:aws:iam::*:root"
        }
      }
    }]
  })
}

# Aplicar a todas as contas de workload
resource "aws_organizations_policy_attachment" "deny_root_workloads" {
  policy_id = aws_organizations_policy.deny_root_user.id
  target_id = aws_organizations_organizational_unit.workloads.id
}
```

**SCP: Restringir regiões**

Serviços globais, como IAM, Route 53 e CloudFront, precisam ficar de fora da restrição. Por isso a política usa `NotAction`. A lista abaixo cobre os mais comuns. Compare com o [exemplo completo da AWS](https://github.com/aws-samples/service-control-policy-examples) antes de aplicar.

```terraform
resource "aws_organizations_policy" "region_restriction" {
  name        = "RegionRestriction"
  description = "Restrict operations to specific regions"
  type        = "SERVICE_CONTROL_POLICY"

  content = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Deny"
      NotAction = [
        "account:*",
        "budgets:*",
        "ce:*",
        "cloudfront:*",
        "ec2:DescribeRegions",
        "globalaccelerator:*",
        "health:*",
        "iam:*",
        "kms:*",
        "organizations:*",
        "route53:*",
        "route53domains:*",
        "s3:GetAccountPublic*",
        "s3:ListAllMyBuckets",
        "s3:PutAccountPublic*",
        "shield:*",
        "sts:*",
        "support:*",
        "trustedadvisor:*",
        "waf:*",
        "wafv2:*"
      ]
      Resource = "*"
      Condition = {
        StringNotEquals = {
          "aws:RequestedRegion" = [
            "us-east-1",
            "us-west-2",
            "sa-east-1"
          ]
        }
      }
    }]
  })
}

resource "aws_organizations_policy_attachment" "region_restriction_workloads" {
  policy_id = aws_organizations_policy.region_restriction.id
  target_id = aws_organizations_organizational_unit.workloads.id
}
```


**SCP: Proteger a auditoria**

Impede que alguém na conta desligue o registro das próprias ações ou saia da organização:

```terraform
resource "aws_organizations_policy" "protect_audit" {
  name        = "ProtectAudit"
  description = "Prevent disabling audit services or leaving the organization"
  type        = "SERVICE_CONTROL_POLICY"

  content = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Deny"
      Action = [
        "cloudtrail:DeleteTrail",
        "cloudtrail:StopLogging",
        "cloudtrail:UpdateTrail",
        "config:DeleteConfigurationRecorder",
        "config:StopConfigurationRecorder",
        "guardduty:DeleteDetector",
        "guardduty:DisassociateFromAdministratorAccount",
        "organizations:LeaveOrganization",
        "securityhub:DisableSecurityHub"
      ]
      Resource = "*"
    }]
  })
}

resource "aws_organizations_policy_attachment" "protect_audit_workloads" {
  policy_id = aws_organizations_policy.protect_audit.id
  target_id = aws_organizations_organizational_unit.workloads.id
}
```

**SCP: Exigir criptografia**

```terraform
resource "aws_organizations_policy" "require_encryption" {
  name        = "RequireEncryption"
  description = "Require encryption for EBS volumes and RDS instances"
  type        = "SERVICE_CONTROL_POLICY"

  content = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "DenyUnencryptedEBS"
        Effect = "Deny"
        Action = [
          "ec2:RunInstances",
          "ec2:CreateVolume"
        ]
        Resource = "arn:aws:ec2:*:*:volume/*"
        Condition = {
          Bool = {
            "ec2:Encrypted" = "false"
          }
        }
      },
      {
        Sid    = "DenyUnencryptedRDS"
        Effect = "Deny"
        Action = [
          "rds:CreateDBInstance",
          "rds:CreateDBCluster"
        ]
        Resource = "*"
        Condition = {
          Bool = {
            "rds:StorageEncrypted" = "false"
          }
        }
      }
    ]
  })
}

resource "aws_organizations_policy_attachment" "require_encryption_production" {
  policy_id = aws_organizations_policy.require_encryption.id
  target_id = aws_organizations_organizational_unit.production.id
}
```

Ative também a criptografia padrão do EBS em cada conta e região. Assim, a SCP vira uma segunda barreira, e não um erro no meio do deploy.

**SCP: Limites do Sandbox**

```terraform
resource "aws_organizations_policy" "sandbox_restrictions" {
  name        = "SandboxRestrictions"
  description = "Limit expensive services in sandbox"
  type        = "SERVICE_CONTROL_POLICY"

  content = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Deny"
      Action = [
        "ec2:RunInstances"
      ]
      Resource = "arn:aws:ec2:*:*:instance/*"
      Condition = {
        StringNotLike = {
          "ec2:InstanceType" = [
            "t2.*",
            "t3.*",
            "t3a.*",
            "t4g.*"
          ]
        }
      }
    }]
  })
}

resource "aws_organizations_policy_attachment" "sandbox_restrictions" {
  policy_id = aws_organizations_policy.sandbox_restrictions.id
  target_id = aws_organizations_organizational_unit.sandbox.id
}
```


## Contas delegadas (Delegated Administrator)

Os serviços de segurança devem ser administrados pela conta Security Tooling, e não pela Management Account. A delegação é feita uma vez, a partir da Management:

```terraform
# delegated_admin.tf (conta Management)

# GuardDuty
resource "aws_guardduty_organization_admin_account" "main" {
  admin_account_id = var.account_ids["security_tooling"]

  depends_on = [aws_organizations_organization.main]
}

# Security Hub
resource "aws_securityhub_organization_admin_account" "main" {
  admin_account_id = var.account_ids["security_tooling"]

  depends_on = [aws_organizations_organization.main]
}

# AWS Config: agregação e regras organizacionais
resource "aws_organizations_delegated_administrator" "config" {
  for_each = toset([
    "config.amazonaws.com",
    "config-multiaccountsetup.amazonaws.com"
  ])

  account_id        = var.account_ids["security_tooling"]
  service_principal = each.value

  depends_on = [aws_organizations_organization.main]
}
```

GuardDuty e Security Hub são regionais. Repita a delegação em cada região que você usa.

### Serviços que suportam delegação

| Serviço | Conta recomendada | Propósito |
|---------|------------------|-----------|
| GuardDuty | Security Tooling | Detecção de ameaças |
| Security Hub | Security Tooling | Agregação de findings |
| Macie | Security Tooling | Proteção de dados sensíveis |
| AWS Config | Security Tooling | Compliance e configuração |
| CloudTrail | Security Tooling | Administração do trail organizacional |
| Firewall Manager | Security Tooling | Políticas de firewall |
| Access Analyzer | Security Tooling | Análise de permissões |


## Rede centralizada com Transit Gateway

Uma arquitetura de rede centralizada permite conectividade entre contas de forma segura e escalável.

### Arquitetura de rede

```
┌─────────────────────────────────────────────────────────┐
│              Network Account (Hub)                       │
│                                                          │
│  ┌──────────────────────────────────────────────────┐  │
│  │         AWS Transit Gateway                       │  │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────┐ │  │
│  │  │ Route Table│  │ Route Table│  │ Route Table│ │  │
│  │  │  Prod      │  │  Non-Prod  │  │  Shared    │ │  │
│  │  └────────────┘  └────────────┘  └────────────┘ │  │
│  └──────────────────────────────────────────────────┘  │
│                                                          │
│  ┌──────────────────────────────────────────────────┐  │
│  │         Inspection VPC (Firewall)                 │  │
│  │  ┌────────────┐  ┌────────────┐                  │  │
│  │  │ Network    │  │ Internet   │                  │  │
│  │  │ Firewall   │  │ Gateway    │                  │  │
│  │  └────────────┘  └────────────┘                  │  │
│  └──────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
                          │
        ┌─────────────────┼─────────────────┐
        │                 │                 │
┌───────▼──────┐  ┌───────▼──────┐  ┌──────▼───────┐
│ Production   │  │ Development  │  │ Shared       │
│ Account      │  │ Account      │  │ Services     │
│              │  │              │  │ Account      │
│ VPC          │  │ VPC          │  │ VPC          │
│ 10.0.0.0/16  │  │ 10.1.0.0/16  │  │ 10.2.0.0/16  │
└──────────────┘  └──────────────┘  └──────────────┘
```

### Implementação do Transit Gateway

Com `auto_accept_shared_attachments`, a conexão das outras contas é aceita sem etapa manual. Mas ela não alcança nada até ser associada a uma route table, o que só a conta Network pode fazer.

```terraform
# transit_gateway.tf (conta Network)

# Transit Gateway
resource "aws_ec2_transit_gateway" "main" {
  description                     = "Main Transit Gateway"
  default_route_table_association = "disable"
  default_route_table_propagation = "disable"
  auto_accept_shared_attachments  = "enable"
  dns_support                     = "enable"
  vpn_ecmp_support                = "enable"

  tags = {
    Name = "main-tgw"
  }
}

# Route Table para Production
resource "aws_ec2_transit_gateway_route_table" "production" {
  transit_gateway_id = aws_ec2_transit_gateway.main.id

  tags = {
    Name = "production-rt"
  }
}

# Route Table para Non-Production
resource "aws_ec2_transit_gateway_route_table" "non_production" {
  transit_gateway_id = aws_ec2_transit_gateway.main.id

  tags = {
    Name = "non-production-rt"
  }
}

# Route Table para Shared Services
resource "aws_ec2_transit_gateway_route_table" "shared" {
  transit_gateway_id = aws_ec2_transit_gateway.main.id

  tags = {
    Name = "shared-rt"
  }
}
```


```terraform
# Compartilhar Transit Gateway com outras contas via RAM
resource "aws_ram_resource_share" "tgw" {
  name                      = "transit-gateway-share"
  allow_external_principals = false

  tags = {
    Name = "tgw-share"
  }
}

resource "aws_ram_resource_association" "tgw" {
  resource_arn       = aws_ec2_transit_gateway.main.arn
  resource_share_arn = aws_ram_resource_share.tgw.arn
}

# Compartilhar com Organization
resource "aws_ram_principal_association" "organization" {
  principal          = data.aws_organizations_organization.main.arn
  resource_share_arn = aws_ram_resource_share.tgw.arn
}

data "aws_organizations_organization" "main" {}
```

### Conectando as VPCs

São duas etapas, em contas diferentes. Primeiro, cada conta de workload conecta a sua VPC ao gateway e aponta a rota para ele:

```terraform
# tgw_attachment.tf (em cada conta de workload)

variable "transit_gateway_id" {
  description = "ID do Transit Gateway compartilhado pela conta Network"
  type        = string
}

variable "vpc_id" {
  type = string
}

variable "private_subnet_ids" {
  description = "Uma subnet por zona de disponibilidade"
  type        = list(string)
}

variable "private_route_table_ids" {
  type = list(string)
}

resource "aws_ec2_transit_gateway_vpc_attachment" "main" {
  transit_gateway_id = var.transit_gateway_id
  vpc_id             = var.vpc_id
  subnet_ids         = var.private_subnet_ids

  tags = {
    Name = "workload-attachment"
  }
}

# Envia o tráfego interno da organização para o Transit Gateway
resource "aws_route" "internal" {
  count                  = length(var.private_route_table_ids)
  route_table_id         = var.private_route_table_ids[count.index]
  destination_cidr_block = "10.0.0.0/8"
  transit_gateway_id     = var.transit_gateway_id

  depends_on = [aws_ec2_transit_gateway_vpc_attachment.main]
}
```

Depois, a conta Network decide quem fala com quem. Associações e propagações ficam aqui porque o RAM compartilha o Transit Gateway, e não as route tables dele:

```terraform
# tgw_routing.tf (conta Network)

variable "attachment_ids" {
  description = "IDs dos attachments criados nas contas de workload"
  type = object({
    production  = string
    development = string
    shared      = string
  })
}

locals {
  route_tables = {
    production  = aws_ec2_transit_gateway_route_table.production.id
    development = aws_ec2_transit_gateway_route_table.non_production.id
    shared      = aws_ec2_transit_gateway_route_table.shared.id
  }

  # Origem => tabelas que aprendem a rota até ela
  propagations = {
    production_to_shared  = { from = "production", to = "shared" }
    development_to_shared = { from = "development", to = "shared" }
    shared_to_production  = { from = "shared", to = "production" }
    shared_to_development = { from = "shared", to = "development" }
  }
}

# Cada VPC consulta a sua própria tabela
resource "aws_ec2_transit_gateway_route_table_association" "main" {
  for_each = local.route_tables

  transit_gateway_attachment_id  = var.attachment_ids[each.key]
  transit_gateway_route_table_id = each.value
}

# Production e Development alcançam Shared Services, mas não uma à outra
resource "aws_ec2_transit_gateway_route_table_propagation" "main" {
  for_each = local.propagations

  transit_gateway_attachment_id  = var.attachment_ids[each.value.from]
  transit_gateway_route_table_id = local.route_tables[each.value.to]
}
```

O isolamento vem do que não está na lista: como não há propagação entre Production e Development, não existe rota entre as duas.

### Inspeção centralizada

Para filtrar a saída para a internet em um ponto só, crie uma VPC de inspeção na conta Network, com Network Firewall e NAT Gateway, e aponte a rota padrão das tabelas do Transit Gateway para ela. Ative o *appliance mode* no attachment dessa VPC, para que ida e volta passem pelo mesmo endpoint.

As regras, as rotas do firewall e os custos estão no artigo [AWS Network Security na Prática](https://thiagoalexandria.com.br/aws-network-security-na-pratica/).


## AWS IAM Identity Center (SSO)

Gerenciar acessos em múltiplas contas sem Identity Center é impraticável. Vamos configurar SSO centralizado.

### Habilitando Identity Center

A ativação é feita no console, a partir da Management Account:

1. Acesse AWS IAM Identity Center
2. Clique em "Enable"
3. Confira a região: a instância fica nela
4. Configure o identity source (diretório próprio ou IdP externo)

Os permission sets podem ser criados com Terraform:

```terraform
# identity_center.tf (conta Management)

data "aws_ssoadmin_instances" "main" {}

# Permission Set para Administradores
resource "aws_ssoadmin_permission_set" "admin" {
  name             = "AdministratorAccess"
  description      = "Full administrator access"
  instance_arn     = tolist(data.aws_ssoadmin_instances.main.arns)[0]
  session_duration = "PT8H"

  tags = {
    Name = "AdministratorAccess"
  }
}

resource "aws_ssoadmin_managed_policy_attachment" "admin" {
  instance_arn       = tolist(data.aws_ssoadmin_instances.main.arns)[0]
  permission_set_arn = aws_ssoadmin_permission_set.admin.arn
  managed_policy_arn = "arn:aws:iam::aws:policy/AdministratorAccess"
}

# Permission Set para Desenvolvedores
resource "aws_ssoadmin_permission_set" "developer" {
  name             = "DeveloperAccess"
  description      = "Developer access with restrictions"
  instance_arn     = tolist(data.aws_ssoadmin_instances.main.arns)[0]
  session_duration = "PT8H"

  tags = {
    Name = "DeveloperAccess"
  }
}

resource "aws_ssoadmin_permission_set_inline_policy" "developer" {
  instance_arn       = tolist(data.aws_ssoadmin_instances.main.arns)[0]
  permission_set_arn = aws_ssoadmin_permission_set.developer.arn

  inline_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "ec2:*",
          "s3:*",
          "lambda:*",
          "dynamodb:*",
          "rds:*",
          "cloudwatch:*",
          "logs:*"
        ]
        Resource = "*"
      },
      {
        Effect = "Deny"
        Action = [
          "ec2:DeleteVpc",
          "ec2:DeleteSubnet",
          "iam:*",
          "organizations:*"
        ]
        Resource = "*"
      }
    ]
  })
}
```


```terraform
# Permission Set para Read-Only
resource "aws_ssoadmin_permission_set" "readonly" {
  name             = "ReadOnlyAccess"
  description      = "Read-only access to all services"
  instance_arn     = tolist(data.aws_ssoadmin_instances.main.arns)[0]
  session_duration = "PT4H"

  tags = {
    Name = "ReadOnlyAccess"
  }
}

resource "aws_ssoadmin_managed_policy_attachment" "readonly" {
  instance_arn       = tolist(data.aws_ssoadmin_instances.main.arns)[0]
  permission_set_arn = aws_ssoadmin_permission_set.readonly.arn
  managed_policy_arn = "arn:aws:iam::aws:policy/ReadOnlyAccess"
}
```

O `DeveloperAccess` acima é um ponto de partida amplo. Reduza as ações ao que o time usa. Como ele nega `iam:*`, criar funções Lambda vai exigir uma permissão específica de `iam:PassRole` para as roles aprovadas.

### Atribuindo permissões a grupos

Atribua sempre a grupos, e não a pessoas. Se você usa um IdP externo com sincronização SCIM, os grupos vêm de lá: troque os `aws_identitystore_group` por data sources.

```terraform
# Criar grupo de administradores
resource "aws_identitystore_group" "admins" {
  identity_store_id = tolist(data.aws_ssoadmin_instances.main.identity_store_ids)[0]
  display_name      = "Administrators"
  description       = "Administrator group"
}

# Criar grupo de desenvolvedores
resource "aws_identitystore_group" "developers" {
  identity_store_id = tolist(data.aws_ssoadmin_instances.main.identity_store_ids)[0]
  display_name      = "Developers"
  description       = "Developer group"
}

# Atribuir AdministratorAccess ao grupo Admins na conta Production
resource "aws_ssoadmin_account_assignment" "admin_production" {
  instance_arn       = tolist(data.aws_ssoadmin_instances.main.arns)[0]
  permission_set_arn = aws_ssoadmin_permission_set.admin.arn

  principal_id   = aws_identitystore_group.admins.group_id
  principal_type = "GROUP"

  target_id   = var.account_ids["production"]
  target_type = "AWS_ACCOUNT"
}

# Atribuir DeveloperAccess ao grupo Developers na conta Development
resource "aws_ssoadmin_account_assignment" "developer_development" {
  instance_arn       = tolist(data.aws_ssoadmin_instances.main.arns)[0]
  permission_set_arn = aws_ssoadmin_permission_set.developer.arn

  principal_id   = aws_identitystore_group.developers.group_id
  principal_type = "GROUP"

  target_id   = var.account_ids["development"]
  target_type = "AWS_ACCOUNT"
}

# Atribuir ReadOnlyAccess ao grupo Developers na conta Production
resource "aws_ssoadmin_account_assignment" "developer_production_readonly" {
  instance_arn       = tolist(data.aws_ssoadmin_instances.main.arns)[0]
  permission_set_arn = aws_ssoadmin_permission_set.readonly.arn

  principal_id   = aws_identitystore_group.developers.group_id
  principal_type = "GROUP"

  target_id   = var.account_ids["production"]
  target_type = "AWS_ACCOUNT"
}
```


### Integração com IdP externo (Okta, Entra ID, Google Workspace)

A troca do identity source também é feita no console:

1. IAM Identity Center → Settings → Identity source
2. Escolha "External identity provider"
3. Troque os metadados SAML entre o IdP e o Identity Center
4. Ative o provisionamento automático (SCIM), se o seu IdP suportar
5. Teste com um usuário antes de migrar o time

### Acesso via CLI com SSO

Depois de configurar, usuários podem acessar via CLI:

```bash
# Configurar perfil SSO
aws configure sso

# Informações necessárias:
# SSO start URL: https://d-xxxxxxxxxx.awsapps.com/start
# SSO Region: us-east-1
# Account ID: 123456789012
# Role name: AdministratorAccess

# Login
aws sso login --profile production-admin

# Usar o perfil
aws s3 ls --profile production-admin
```

**Arquivo `~/.aws/config`**:

```ini
[sso-session company]
sso_start_url = https://d-xxxxxxxxxx.awsapps.com/start
sso_region = us-east-1
sso_registration_scopes = sso:account:access

[profile production-admin]
sso_session = company
sso_account_id = 123456789012
sso_role_name = AdministratorAccess
region = us-east-1

[profile development-dev]
sso_session = company
sso_account_id = 987654321098
sso_role_name = DeveloperAccess
region = us-east-1
```


## Logs e auditoria centralizados

Configure CloudTrail e AWS Config para todas as contas.

### CloudTrail organizacional

O bucket fica na conta Log Archive, longe de quem opera os workloads:

```terraform
# cloudtrail_bucket.tf (conta Log Archive)

variable "management_account_id" {
  type = string
}

variable "organization_id" {
  description = "ID da organização, no formato o-xxxxxxxxxx"
  type        = string
}

data "aws_caller_identity" "current" {}

locals {
  trail_arn = "arn:aws:cloudtrail:us-east-1:${var.management_account_id}:trail/organization-trail"
}

resource "aws_s3_bucket" "cloudtrail" {
  bucket = "organization-cloudtrail-${data.aws_caller_identity.current.account_id}"
}

resource "aws_s3_bucket_versioning" "cloudtrail" {
  bucket = aws_s3_bucket.cloudtrail.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_policy" "cloudtrail" {
  bucket = aws_s3_bucket.cloudtrail.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "AWSCloudTrailAclCheck"
        Effect    = "Allow"
        Principal = { Service = "cloudtrail.amazonaws.com" }
        Action    = "s3:GetBucketAcl"
        Resource  = aws_s3_bucket.cloudtrail.arn
        Condition = {
          StringEquals = { "aws:SourceArn" = local.trail_arn }
        }
      },
      {
        Sid       = "AWSCloudTrailWrite"
        Effect    = "Allow"
        Principal = { Service = "cloudtrail.amazonaws.com" }
        Action    = "s3:PutObject"
        Resource = [
          "${aws_s3_bucket.cloudtrail.arn}/AWSLogs/${var.management_account_id}/*",
          "${aws_s3_bucket.cloudtrail.arn}/AWSLogs/${var.organization_id}/*"
        ]
        Condition = {
          StringEquals = {
            "s3:x-amz-acl"  = "bucket-owner-full-control"
            "aws:SourceArn" = local.trail_arn
          }
        }
      }
    ]
  })
}

output "cloudtrail_bucket" {
  value = aws_s3_bucket.cloudtrail.id
}
```

O trail é criado na Management Account e passa a registrar todas as contas da organização:

```terraform
# cloudtrail.tf (conta Management)

variable "cloudtrail_bucket" {
  description = "Nome do bucket criado na conta Log Archive"
  type        = string
}

resource "aws_cloudtrail" "organization" {
  name                          = "organization-trail"
  s3_bucket_name                = var.cloudtrail_bucket
  include_global_service_events = true
  is_multi_region_trail         = true
  is_organization_trail         = true
  enable_log_file_validation    = true

  depends_on = [aws_organizations_organization.main]
}
```

Esse trail grava só eventos de gerenciamento. Eventos de dados, como leitura de objetos no S3, são cobrados à parte e geram muito volume em uma organização inteira. Ligue apenas para os buckets que precisam.


### AWS Config organizacional

O aggregator reúne em um lugar o que o AWS Config registra em cada conta. Ele não liga o Config nas contas: o *configuration recorder* precisa estar ativo em todas, pelo Control Tower, pelo AFT ou por StackSets.

```terraform
# config.tf (conta Security Tooling)

# IAM Role para o aggregator
resource "aws_iam_role" "config_aggregator" {
  name = "config-aggregator-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "config.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "config_aggregator" {
  role       = aws_iam_role.config_aggregator.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSConfigRoleForOrganizations"
}

resource "aws_config_configuration_aggregator" "organization" {
  name = "organization-aggregator"

  organization_aggregation_source {
    all_regions = true
    role_arn    = aws_iam_role.config_aggregator.arn
  }

  depends_on = [aws_iam_role_policy_attachment.config_aggregator]
}

# Regras aplicadas em todas as contas
resource "aws_config_organization_managed_rule" "required_tags" {
  name            = "required-tags"
  rule_identifier = "REQUIRED_TAGS"

  input_parameters = jsonencode({
    tag1Key = "Environment"
    tag2Key = "Owner"
    tag3Key = "CostCenter"
  })
}

resource "aws_config_organization_managed_rule" "encrypted_volumes" {
  name            = "encrypted-volumes"
  rule_identifier = "ENCRYPTED_VOLUMES"
}

resource "aws_config_organization_managed_rule" "s3_bucket_public_read_prohibited" {
  name            = "s3-bucket-public-read-prohibited"
  rule_identifier = "S3_BUCKET_PUBLIC_READ_PROHIBITED"
}
```


## Automação com AWS Control Tower

AWS Control Tower automatiza a criação e governança de multi-account.

### Habilitando Control Tower

**Via Console**:
1. Acesse AWS Control Tower
2. Clique em "Set up landing zone"
3. Configure:
   - Home region: us-east-1
   - Regiões adicionais: us-west-2, sa-east-1
   - Log Archive account email
   - Audit account email
4. Aguarde a conclusão, que pode levar cerca de uma hora

### Account Factory for Terraform (AFT)

Para provisionamento escalável e automatizado de contas, use o **Account Factory for Terraform (AFT)** em vez do Account Factory padrão do Control Tower.

**Por que AFT é superior**:

* **Infrastructure as Code**: Contas versionadas no Git
* **Customizações avançadas**: Terraform modules aplicados automaticamente
* **Pipeline integrado**: CI/CD nativo para mudanças
* **Baseline consistente**: Mesmas configurações em todas as contas
* **Auditoria completa**: Histórico de mudanças rastreável

O AFT trabalha com quatro repositórios:

| Repositório | O que guarda |
|-------------|--------------|
| `aft-account-request` | Os pedidos de conta |
| `aft-global-customizations` | O que vale para todas as contas |
| `aft-account-customizations` | O que vale para um tipo de conta |
| `aft-account-provisioning-customizations` | Etapas extras durante a criação |

**Exemplo de pedido de conta** (`aft-account-request/terraform/production.tf`):

```hcl
module "production_account" {
  source = "./modules/aft-account-request"

  control_tower_parameters = {
    AccountEmail = "aws-app-production@company.com"
    AccountName  = "App-Production"
    # Para uma OU dentro de outra, informe também o ID
    ManagedOrganizationalUnit = "Production (ou-xxxx-xxxxxxxx)"
    SSOUserEmail              = "admin@company.com"
    SSOUserFirstName          = "Admin"
    SSOUserLastName           = "User"
  }

  account_tags = {
    Environment = "production"
    Application = "app-name"
    CostCenter  = "engineering"
    Owner       = "team-platform"
  }

  change_management_parameters = {
    change_requested_by = "team-platform"
    change_reason       = "Nova conta de produção da aplicação"
  }

  custom_fields = {}

  # Pasta em aft-account-customizations
  account_customizations_name = "production-baseline"
}
```

Para entender a arquitetura do AFT, leia:
👉 [Account Factory for Terraform: A Chave para o Provisionamento Escalável de Contas AWS](https://thiagoalexandria.com.br/account-factory-for-terraform-a-chave-para-o-provisionamento-escalavel-de-contas-aws/)


## Gestão de custos multi-account

### Consolidated Billing

Todos os custos são consolidados na Management Account, mas você pode ver por conta individual.

**Via AWS CLI**:

```bash
# Custos por conta no último mês
aws ce get-cost-and-usage \
  --time-period Start=2026-12-01,End=2027-01-01 \
  --granularity MONTHLY \
  --metrics UnblendedCost \
  --group-by Type=DIMENSION,Key=LINKED_ACCOUNT

# Custos por serviço em uma conta específica
aws ce get-cost-and-usage \
  --time-period Start=2026-12-01,End=2027-01-01 \
  --granularity MONTHLY \
  --metrics UnblendedCost \
  --group-by Type=DIMENSION,Key=SERVICE \
  --filter file://filter.json
```

**Arquivo `filter.json`**:

```json
{
  "Dimensions": {
    "Key": "LINKED_ACCOUNT",
    "Values": ["123456789012"]
  }
}
```

### Budgets por conta

```terraform
# budgets.tf (conta Management)

# Budget para conta de Production
resource "aws_budgets_budget" "production" {
  name              = "production-monthly-budget"
  budget_type       = "COST"
  limit_amount      = "5000"
  limit_unit        = "USD"
  time_period_start = "2027-01-01_00:00"
  time_unit         = "MONTHLY"

  cost_filter {
    name = "LinkedAccount"
    values = [
      var.account_ids["production"]
    ]
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 80
    threshold_type             = "PERCENTAGE"
    notification_type          = "ACTUAL"
    subscriber_email_addresses = ["finance@company.com"]
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 100
    threshold_type             = "PERCENTAGE"
    notification_type          = "ACTUAL"
    subscriber_email_addresses = ["finance@company.com", "cto@company.com"]
  }
}
```

### Cost Allocation Tags

```terraform
# cost_tags.tf (conta Management)

# Ativar tags para cost allocation
resource "aws_ce_cost_allocation_tag" "environment" {
  tag_key = "Environment"
  status  = "Active"
}

resource "aws_ce_cost_allocation_tag" "cost_center" {
  tag_key = "CostCenter"
  status  = "Active"
}

resource "aws_ce_cost_allocation_tag" "project" {
  tag_key = "Project"
  status  = "Active"
}
```

A tag só pode ser ativada depois de já ter sido usada em algum recurso. Se o Terraform falhar aqui, aplique a tag primeiro e tente no dia seguinte.


## Segurança centralizada

### GuardDuty organizacional

```terraform
# guardduty.tf (conta Security Tooling)

resource "aws_guardduty_detector" "main" {
  enable = true
}

# Habilita em todas as contas, atuais e novas
resource "aws_guardduty_organization_configuration" "main" {
  detector_id                      = aws_guardduty_detector.main.id
  auto_enable_organization_members = "ALL"
}

# Proteções adicionais, cobradas à parte
resource "aws_guardduty_organization_configuration_feature" "main" {
  for_each = toset([
    "S3_DATA_EVENTS",
    "EKS_AUDIT_LOGS",
    "EBS_MALWARE_PROTECTION"
  ])

  detector_id = aws_guardduty_detector.main.id
  name        = each.value
  auto_enable = "ALL"

  depends_on = [aws_guardduty_organization_configuration.main]
}
```

### Security Hub organizacional

Com a configuração central, uma única política define os padrões de todas as contas:

```terraform
# security_hub.tf (conta Security Tooling)

variable "organization_root_id" {
  description = "ID da raiz da organização, no formato r-xxxx"
  type        = string
}

resource "aws_securityhub_account" "main" {
  enable_default_standards = false
}

resource "aws_securityhub_finding_aggregator" "main" {
  linking_mode = "ALL_REGIONS"

  depends_on = [aws_securityhub_account.main]
}

resource "aws_securityhub_organization_configuration" "main" {
  auto_enable           = false
  auto_enable_standards = "NONE"

  organization_configuration {
    configuration_type = "CENTRAL"
  }

  depends_on = [aws_securityhub_finding_aggregator.main]
}

resource "aws_securityhub_configuration_policy" "baseline" {
  name        = "baseline"
  description = "Padrões mínimos para todas as contas"

  configuration_policy {
    service_enabled = true
    enabled_standard_arns = [
      "arn:aws:securityhub:us-east-1::standards/aws-foundational-security-best-practices/v/1.0.0",
      "arn:aws:securityhub:us-east-1::standards/cis-aws-foundations-benchmark/v/5.0.0"
    ]

    security_controls_configuration {
      disabled_control_identifiers = []
    }
  }

  depends_on = [aws_securityhub_organization_configuration.main]
}

resource "aws_securityhub_configuration_policy_association" "root" {
  target_id = var.organization_root_id
  policy_id = aws_securityhub_configuration_policy.baseline.id
}
```

Na documentação e no console, esse serviço aparece hoje como Security Hub CSPM.


## Variações da estrutura

A arquitetura de referência não é a única. Duas variações comuns:

### SaaS com uma conta por cliente

```
Root
├── Security OU
├── Infrastructure OU
└── Tenants OU
    ├── Customer-A
    ├── Customer-B
    └── Customer-C
```

Faz sentido quando o contrato ou a regulação exige isolamento forte. Com muitos clientes pequenos, o custo fixo e a operação por conta pesam: avalie isolar dentro da aplicação.

### Aplicações independentes

```
Root
├── Security OU
├── Infrastructure OU
└── Workloads OU
    ├── Production OU
    │   ├── App-A-Prod
    │   └── App-B-Prod
    └── Non-Production OU
        ├── App-A-Dev
        └── App-B-Dev
```

Mantenha a divisão por ambiente nas OUs e a divisão por aplicação nas contas. As SCPs costumam mudar de um ambiente para outro, e não de uma aplicação para outra.

Evite criar OUs por região ou copiando o organograma da empresa. Região se controla com SCP, e organograma muda com frequência.


## Erros comuns e como evitar

### 1. Usar Management Account para workloads

**Erro**: Rodar aplicações na Management Account.

**Correto**: Management Account deve ser usada apenas para gerenciamento do Organizations. Crie contas separadas para workloads.

### 2. Não planejar CIDR blocks

**Erro**: Usar CIDRs sobrepostos entre contas.

**Correto**: Planeje o IP addressing desde o início:
- Production: 10.0.0.0/16
- Development: 10.1.0.0/16
- Shared Services: 10.2.0.0/16
- Network: 10.255.0.0/16

### 3. Não aplicar SCPs

**Erro**: Criar a estrutura de OUs e deixar só a política padrão, que permite tudo.

**Correto**: Comece pelas quatro básicas: usuário root, regiões, proteção da auditoria e criptografia.

### 4. Não usar Identity Center

**Erro**: Criar usuários IAM em cada conta.

**Correto**: Use Identity Center para SSO centralizado.

### 5. Logs não centralizados

**Erro**: CloudTrail e Config por conta.

**Correto**: Trail organizacional com bucket na conta Log Archive e aggregator do Config na Security Tooling.

### 6. Não automatizar criação de contas

**Erro**: Criar contas manualmente via console sem padronização.

**Correto**: Use Account Factory for Terraform (AFT) para:
* Padronização automática de configurações
* Baseline de segurança aplicado em todas as contas
* Versionamento e auditoria de mudanças
* Self-service para times com aprovação

Leia mais: [Account Factory for Terraform](https://thiagoalexandria.com.br/account-factory-for-terraform-a-chave-para-o-provisionamento-escalavel-de-contas-aws/)

### 7. Não testar SCPs antes de aplicar

**Erro**: Aplicar SCP diretamente em produção.

**Correto**: Teste em conta sandbox primeiro, depois aplique gradualmente.


## Checklist de implementação

Antes de ir para produção:

**Estrutura organizacional**:
- [ ] AWS Organizations habilitado com all features
- [ ] OUs criadas seguindo a arquitetura de referência
- [ ] Contas criadas nas OUs corretas
- [ ] Naming convention documentado

**Segurança**:
- [ ] SCPs testadas e aplicadas nas OUs de workload
- [ ] Usuário root da Management Account com MFA
- [ ] Identity Center configurado
- [ ] Permission Sets criados
- [ ] Grupos e usuários configurados
- [ ] GuardDuty habilitado em todas as contas
- [ ] Security Hub habilitado em todas as contas

**Rede**:
- [ ] Transit Gateway criado na conta Network
- [ ] VPCs criadas com CIDRs não sobrepostos
- [ ] Attachments configurados
- [ ] Route tables configuradas
- [ ] Inspection VPC implementada (se necessário)

**Governança**:
- [ ] CloudTrail organizacional habilitado
- [ ] AWS Config ativo em todas as contas
- [ ] AWS Config aggregator configurado
- [ ] Config Rules aplicadas
- [ ] Budgets configurados por conta
- [ ] Cost Allocation Tags ativadas

**Automação**:
- [ ] Control Tower habilitado (opcional)
- [ ] Account Factory for Terraform (AFT) configurado
- [ ] Account request repository criado
- [ ] Account customizations definidas
- [ ] Terraform/IaC para todas as configurações
- [ ] CI/CD para mudanças de infraestrutura

**Documentação**:
- [ ] Arquitetura documentada
- [ ] Runbooks criados
- [ ] Processo de criação de contas documentado
- [ ] Processo de acesso documentado
- [ ] Disaster recovery plan


## Custos estimados

A estrutura em si não custa nada. O que pesa são os serviços que rodam em todas as contas. Valores de lista em us-east-1, consultados em janeiro de 2027:

| Serviço | Como é cobrado |
|---------|----------------|
| Organizations, OUs e SCPs | Sem custo |
| IAM Identity Center | Sem custo |
| Control Tower | Sem custo próprio, você paga os serviços que ele liga |
| CloudTrail | Primeira cópia dos eventos de gerenciamento sem custo; cópias extras a US$ 2 por 100 mil eventos |
| AWS Config | US$ 0,003 por item registrado, mais US$ 0,001 por avaliação de regra |
| Transit Gateway | US$ 0,05 por hora por VPC conectada, mais US$ 0,02 por GB |
| GuardDuty e Security Hub | Por volume analisado e por verificação, em cada conta e região |

Dois pontos que surpreendem na fatura:

- **Transit Gateway**: três VPCs conectadas custam cerca de US$ 110 por mês (3 x US$ 0,05 x 730 horas), mesmo sem tráfego.
- **AWS Config**: em contas com recursos que nascem e morrem o tempo todo, como nodes de EKS, o número de itens registrados dispara. Avalie a gravação diária para esses tipos.

GuardDuty e Security Hub oferecem período de teste. Ligue em todas as contas, acompanhe a estimativa no console e decida com os seus números. Trails antigos, criados em cada conta antes da organização, viram cópias extras: remova-os depois de validar o trail organizacional.

## Próximos passos

Depois de implementar a estrutura base:

### 1. Implementar FinOps

- Configure Cost Anomaly Detection
- Crie dashboards de custos por conta/OU
- Implemente tagging strategy
- Configure Savings Plans e Reserved Instances

### 2. Melhorar segurança

- Implemente AWS Systems Manager Session Manager
- Configure AWS Backup centralizado
- Implemente AWS Secrets Manager
- Configure Amazon Macie para proteção de dados

### 3. Automação avançada

- Implemente Infrastructure as Code para tudo
- Configure pipelines de CI/CD
- Automatize resposta a incidentes
- Implemente self-service para desenvolvedores

### 4. Compliance contínuo

- Configure AWS Audit Manager
- Implemente relatórios automatizados
- Configure alertas de compliance
- Documente processos de auditoria


## Conclusão

Estruturar um ambiente multi-account na AWS não é apenas uma boa prática, é uma necessidade para organizações que levam segurança, governança e escalabilidade a sério.

Com a implementação que vimos neste artigo, você tem:

* **Isolamento de segurança**: Cada conta é uma barreira de segurança independente
* **Governança centralizada**: Políticas aplicadas via Organizations e SCPs
* **Controle financeiro**: Custos separados e rastreáveis por conta
* **Rede escalável**: Transit Gateway conectando todas as contas
* **Acesso unificado**: Identity Center para SSO em todas as contas
* **Auditoria completa**: CloudTrail e Config centralizados
* **Automação**: AFT para criação padronizada de contas

Os principais pontos para lembrar:

1. **Planeje antes de implementar**: Defina OUs, nomes e faixas de IP
2. **Comece pequeno**: Implemente a estrutura base e expanda gradualmente
3. **Automatize**: Use Terraform ou CloudFormation desde o início
4. **Segurança em camadas**: SCPs + Identity Center + GuardDuty + Security Hub
5. **Monitore constantemente**: CloudTrail, Config, Cost Explorer

A diferença entre organizações que escalam com sucesso e aquelas que enfrentam problemas está na fundação. Uma estrutura multi-account bem planejada é essa fundação.

Não espere ter problemas para implementar. Comece certo desde o início. Multi-account não é complexidade desnecessária. É a forma correta de usar AWS em escala.
