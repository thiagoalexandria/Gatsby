---
image: /assets/img/AWS.png
title: AWS Network Security na Prática
description: Em ambientes na AWS, a exposição indevida de serviços acontece mais
  rápido do que muitos imaginam. Um Security Group mal configurado, uma porta
  aberta para 0.0.0.0/0 ou a ausência de monitoramento de tráfego pode ser
  suficiente para transformar uma aplicação comum em alvo constante de
  varreduras e tentativas de invasão. O problema raramente está na falta de
  recursos de segurança — mas sim na forma como eles são projetados e operados.
  Neste artigo, exploramos como estruturar uma arquitetura de rede realmente
  segura na prática, combinando camadas de proteção, visibilidade e controle
  para reduzir riscos antes que eles se tornem incidentes.
date: 2026-03-20
category: aws
background: "#FF9900"
tags:
  - AWS
  - AWSNETWORKSECURITY
  - AMAZONVPC
  - SECURITYGROUPS
  - NETWORKACLS
  - VPCFLOWLOGS
  - AWSNETWORKFIREWALL
  - DEFENSEINDEPTH
  - CLOUDSECURITY
  - SEGURANCAEMNUVEM
  - ARQUITETURADEREDES
  - INFRAESTRUTURAEMNUVEM
  - PROTECAODEINFRAESTRUTURA
  - CLOUDMONITORING
categories:
  - AWS
  - AWSNETWORKSECURITY
  - AMAZONVPC
  - SECURITYGROUPS
  - NETWORKACLS
  - VPCFLOWLOGS
  - AWSNETWORKFIREWALL
  - DEFENSEINDEPTH
  - CLOUDSECURITY
  - SEGURANCAEMNUVEM
  - ARQUITETURADEREDES
  - INFRAESTRUTURAEMNUVEM
  - PROTECAODEINFRAESTRUTURA
  - CLOUDMONITORING
---
Segurança de rede na AWS não começa no firewall, começa na arquitetura. Em muitos ambientes, a proteção é tratada como ajuste fino após o deploy, quando na verdade deveria ser parte estrutural do desenho da VPC. Um servidor exposto à internet pode receber milhares de tentativas de acesso em poucas horas, e na maioria dos casos o problema não é sofisticado: é configuração.

Neste artigo, você vai aprender:

* Como estruturar defesa em profundidade com Security Groups, NACLs, WAF e Network Firewall
* Quando usar cada camada de proteção e como elas se complementam
* Implementação prática com Terraform de uma arquitetura multi-camadas
* Como monitorar e validar a efetividade das suas regras de segurança
* Casos de uso e armadilhas comuns

No final, você terá uma arquitetura de referência que pode adaptar para seus próprios ambientes.

## O modelo de defesa em profundidade

Defesa em profundidade (Defense in Depth) é o princípio de criar múltiplas camadas de segurança, onde cada uma compensa as limitações da outra. Na AWS, isso significa combinar diferentes serviços de rede, cada um operando em um nível diferente do modelo OSI.

### As quatro camadas de proteção

1. **Security Groups (Camadas 3 e 4 - Stateful)**
   * Firewall de instância, opera no nível de ENI
   * Stateful: retorno automático de conexões estabelecidas
   * Permite apenas regras de permissão (allow)
   * Ideal para controle granular por recurso

2. **Network ACLs (Camadas 3 e 4 - Stateless)**
   * Firewall de subnet, avaliado antes do Security Group na entrada
   * Stateless: requer regras explícitas de entrada e saída
   * Suporta regras de negação (deny)
   * Ideal para bloqueios amplos e proteção de subnet

3. **AWS WAF (Camada 7 - Application)**
   * Proteção de aplicações web
   * Inspeção de conteúdo HTTP/HTTPS
   * Proteção contra OWASP Top 10
   * Ideal para APIs e aplicações web

4. **AWS Network Firewall (Camadas 3-7 - Stateful)**
   * Firewall gerenciado de VPC
   * Inspeção profunda de pacotes (DPI)
   * Filtragem por domínio e IPS/IDS
   * Ideal para tráfego leste-oeste e saída para internet


### Quando usar cada camada

| Cenário | Security Group | NACL | WAF | Network Firewall |
|---------|---------------|------|-----|------------------|
| Controlar acesso entre microsserviços | ✅ | ❌ | ❌ | ❌ |
| Bloquear IPs maliciosos conhecidos | ❌ | ✅ | ✅ | ✅ |
| Proteger contra SQL Injection | ❌ | ❌ | ✅ | ❌ |
| Filtrar tráfego de saída por domínio | ❌ | ❌ | ❌ | ✅ |
| Inspeção de tráfego criptografado (TLS) | ❌ | ❌ | ✅ | ⚠️ |
| Proteção DDoS camada 7 | ❌ | ❌ | ✅ | ❌ |
| Controle de portas por subnet | ⚠️ | ✅ | ❌ | ✅ |

Duas observações sobre a tabela:

* Security Groups só têm regras de permissão, então não servem para bloquear um IP específico.
* O WAF enxerga o conteúdo HTTPS porque o ALB encerra o TLS antes da inspeção. O Network Firewall só vê o conteúdo se você configurar a inspeção de TLS, que é cobrada à parte. Sem ela, ele ainda filtra por domínio usando o SNI.

## Arquitetura de referência

Vamos construir uma arquitetura completa com todas as camadas de segurança. O cenário:

* Application Load Balancer na subnet pública
* Aplicação web em EC2 na subnet privada
* Banco de dados RDS em subnet isolada, sem rota para a internet
* Network Firewall e NAT Gateway em subnets próprias, para controlar a saída

O foco aqui é a rede. As instâncias EC2, o target group, os listeners do ALB e o RDS ficam fora do código.


### Diagrama da arquitetura

```
Internet
    |
    v
[AWS WAF] ← Camada 7: Proteção de aplicação
    |
    v
[ALB - Subnet Pública]
    |
    v
[Security Group ALB] ← Camada 4: Controle stateful
    |
    v
[NACL Subnet Privada] ← Camada 4: Controle stateless
    |
    v
[EC2 - Subnet Privada]
    |
    v
[Security Group EC2]
    |
    v
[Security Group RDS]
    |
    v
[RDS - Subnet Isolada]

Saída para Internet:
[EC2] → [Network Firewall] → [NAT Gateway] → [Internet Gateway]
```

## Hands-on: Implementando a arquitetura

### Pré-requisitos

* Conta AWS com permissões administrativas
* Terraform 1.5 ou superior, com o provider AWS 6.x
* AWS CLI configurado

**Atenção ao custo**: o Network Firewall cobra por hora, mesmo sem tráfego. Se for só um laboratório, rode `terraform destroy` ao terminar. Os valores estão no fim do artigo.


### 1. Estrutura base da VPC

**Arquivo `vpc.tf`**:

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
}

resource "aws_vpc" "main" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_hostnames = true
  enable_dns_support   = true

  tags = {
    Name        = "secure-vpc"
    Environment = "production"
  }
}

# Subnets públicas (ALB)
resource "aws_subnet" "public" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.0.${count.index}.0/24"
  availability_zone = data.aws_availability_zones.available.names[count.index]

  tags = {
    Name = "public-subnet-${count.index + 1}"
    Tier = "public"
  }
}

# Subnets privadas (EC2)
resource "aws_subnet" "private" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.0.${count.index + 10}.0/24"
  availability_zone = data.aws_availability_zones.available.names[count.index]

  tags = {
    Name = "private-subnet-${count.index + 1}"
    Tier = "private"
  }
}

# Subnets isoladas (RDS)
resource "aws_subnet" "isolated" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.0.${count.index + 20}.0/24"
  availability_zone = data.aws_availability_zones.available.names[count.index]

  tags = {
    Name = "isolated-subnet-${count.index + 1}"
    Tier = "isolated"
  }
}

# Subnets do Network Firewall
resource "aws_subnet" "firewall" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.0.${count.index + 30}.0/24"
  availability_zone = data.aws_availability_zones.available.names[count.index]

  tags = {
    Name = "firewall-subnet-${count.index + 1}"
    Tier = "firewall"
  }
}

# Subnets do NAT Gateway
resource "aws_subnet" "nat" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.0.${count.index + 40}.0/24"
  availability_zone = data.aws_availability_zones.available.names[count.index]

  tags = {
    Name = "nat-subnet-${count.index + 1}"
    Tier = "nat"
  }
}

data "aws_availability_zones" "available" {
  state = "available"
}
```

### 2. Roteamento

É o roteamento que faz o tráfego passar pelo firewall. Sem as rotas abaixo, o Network Firewall existe, é cobrado e não inspeciona nada.

O caminho de saída em cada zona de disponibilidade fica assim:

| Subnet | Destino | Próximo salto |
|--------|---------|---------------|
| Pública (ALB) | `0.0.0.0/0` | Internet Gateway |
| Privada (EC2) | `0.0.0.0/0` | Endpoint do firewall |
| Firewall | `0.0.0.0/0` | NAT Gateway |
| NAT | `0.0.0.0/0` | Internet Gateway |
| NAT | CIDR da subnet privada | Endpoint do firewall |
| Isolada (RDS) | nenhum | Só rota local |

A última rota da subnet do NAT é a mais fácil de esquecer. Ela faz a resposta voltar pelo mesmo firewall. Como ele é stateful, precisa ver os dois lados da conexão. É também por isso que o NAT não divide a subnet com o ALB: essa rota desviaria para o firewall o tráfego do ALB para as instâncias, mas não a resposta.

**Arquivo `routes.tf`**:

```terraform
resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id

  tags = {
    Name = "secure-igw"
  }
}

resource "aws_eip" "nat" {
  count  = 2
  domain = "vpc"
}

resource "aws_nat_gateway" "main" {
  count         = 2
  allocation_id = aws_eip.nat[count.index].id
  subnet_id     = aws_subnet.nat[count.index].id

  tags = {
    Name = "nat-${count.index + 1}"
  }

  depends_on = [aws_internet_gateway.main]
}

# Endpoint do firewall em cada zona de disponibilidade
locals {
  firewall_endpoints = {
    for state in aws_networkfirewall_firewall.main.firewall_status[0].sync_states :
    state.availability_zone => state.attachment[0].endpoint_id
  }
}

# Pública: sai direto pelo Internet Gateway
resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }

  tags = {
    Name = "public-rt"
  }
}

resource "aws_route_table_association" "public" {
  count          = 2
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}

# Privada: toda saída passa pelo firewall da mesma zona
resource "aws_route_table" "private" {
  count  = 2
  vpc_id = aws_vpc.main.id

  route {
    cidr_block      = "0.0.0.0/0"
    vpc_endpoint_id = local.firewall_endpoints[aws_subnet.private[count.index].availability_zone]
  }

  tags = {
    Name = "private-rt-${count.index + 1}"
  }
}

resource "aws_route_table_association" "private" {
  count          = 2
  subnet_id      = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private[count.index].id
}

# Firewall: o que foi liberado segue para o NAT
resource "aws_route_table" "firewall" {
  count  = 2
  vpc_id = aws_vpc.main.id

  route {
    cidr_block     = "0.0.0.0/0"
    nat_gateway_id = aws_nat_gateway.main[count.index].id
  }

  tags = {
    Name = "firewall-rt-${count.index + 1}"
  }
}

resource "aws_route_table_association" "firewall" {
  count          = 2
  subnet_id      = aws_subnet.firewall[count.index].id
  route_table_id = aws_route_table.firewall[count.index].id
}

# NAT: sai pelo Internet Gateway e devolve a resposta pelo firewall
resource "aws_route_table" "nat" {
  count  = 2
  vpc_id = aws_vpc.main.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }

  route {
    cidr_block      = aws_subnet.private[count.index].cidr_block
    vpc_endpoint_id = local.firewall_endpoints[aws_subnet.nat[count.index].availability_zone]
  }

  tags = {
    Name = "nat-rt-${count.index + 1}"
  }
}

resource "aws_route_table_association" "nat" {
  count          = 2
  subnet_id      = aws_subnet.nat[count.index].id
  route_table_id = aws_route_table.nat[count.index].id
}

# Isolada: sem rota para fora da VPC
resource "aws_route_table" "isolated" {
  vpc_id = aws_vpc.main.id

  tags = {
    Name = "isolated-rt"
  }
}

resource "aws_route_table_association" "isolated" {
  count          = 2
  subnet_id      = aws_subnet.isolated[count.index].id
  route_table_id = aws_route_table.isolated.id
}
```

O `firewall_endpoints` só existe depois que o firewall da seção 6 é criado. O Terraform resolve essa ordem sozinho.


### 3. Camada 1: Network ACLs

**Arquivo `nacls.tf`**:

```terraform
# NACL para subnet pública
resource "aws_network_acl" "public" {
  vpc_id     = aws_vpc.main.id
  subnet_ids = aws_subnet.public[*].id

  # Permite HTTP de qualquer origem
  ingress {
    protocol   = "tcp"
    rule_no    = 100
    action     = "allow"
    cidr_block = "0.0.0.0/0"
    from_port  = 80
    to_port    = 80
  }

  # Permite HTTPS de qualquer origem
  ingress {
    protocol   = "tcp"
    rule_no    = 110
    action     = "allow"
    cidr_block = "0.0.0.0/0"
    from_port  = 443
    to_port    = 443
  }

  # Permite portas efêmeras (respostas das instâncias ao ALB)
  ingress {
    protocol   = "tcp"
    rule_no    = 120
    action     = "allow"
    cidr_block = "10.0.10.0/23" # Range das subnets privadas
    from_port  = 1024
    to_port    = 65535
  }

  # Bloqueia IPs maliciosos conhecidos (exemplo)
  ingress {
    protocol   = -1
    rule_no    = 50
    action     = "deny"
    cidr_block = "192.0.2.0/24" # IP de exemplo
    from_port  = 0
    to_port    = 0
  }

  # Permite todo tráfego de saída
  egress {
    protocol   = -1
    rule_no    = 100
    action     = "allow"
    cidr_block = "0.0.0.0/0"
    from_port  = 0
    to_port    = 0
  }

  tags = {
    Name = "public-nacl"
  }
}
```


```terraform
# NACL para subnet privada
resource "aws_network_acl" "private" {
  vpc_id     = aws_vpc.main.id
  subnet_ids = aws_subnet.private[*].id

  # Permite tráfego da subnet pública
  ingress {
    protocol   = "tcp"
    rule_no    = 100
    action     = "allow"
    cidr_block = "10.0.0.0/23" # Range das subnets públicas
    from_port  = 8080
    to_port    = 8080
  }

  # Nega a porta 8080 para as demais origens. Sem esta regra, a
  # liberação das portas efêmeras abaixo também abriria a 8080.
  ingress {
    protocol   = "tcp"
    rule_no    = 105
    action     = "deny"
    cidr_block = "0.0.0.0/0"
    from_port  = 8080
    to_port    = 8080
  }

  # Permite portas efêmeras (respostas da internet e do banco)
  ingress {
    protocol   = "tcp"
    rule_no    = 110
    action     = "allow"
    cidr_block = "0.0.0.0/0"
    from_port  = 1024
    to_port    = 65535
  }

  # Permite todo tráfego de saída
  egress {
    protocol   = -1
    rule_no    = 100
    action     = "allow"
    cidr_block = "0.0.0.0/0"
    from_port  = 0
    to_port    = 0
  }

  tags = {
    Name = "private-nacl"
  }
}

# NACL para subnet isolada (RDS)
resource "aws_network_acl" "isolated" {
  vpc_id     = aws_vpc.main.id
  subnet_ids = aws_subnet.isolated[*].id

  # Permite apenas tráfego da subnet privada
  ingress {
    protocol   = "tcp"
    rule_no    = 100
    action     = "allow"
    cidr_block = "10.0.10.0/23" # Range das subnets privadas
    from_port  = 3306
    to_port    = 3306
  }

  # Permite apenas a resposta para a subnet privada
  egress {
    protocol   = "tcp"
    rule_no    = 100
    action     = "allow"
    cidr_block = "10.0.10.0/23"
    from_port  = 1024
    to_port    = 65535
  }

  tags = {
    Name = "isolated-nacl"
  }
}
```

As subnets do firewall e do NAT continuam com a NACL padrão da VPC, que libera tudo. Quem filtra esse trecho é o próprio Network Firewall.


### 4. Camada 2: Security Groups

**Arquivo `security_groups.tf`**:

```terraform
# Security Group para ALB
resource "aws_security_group" "alb" {
  name        = "alb-sg"
  description = "Security group for Application Load Balancer"
  vpc_id      = aws_vpc.main.id

  # Permite HTTP da internet
  ingress {
    description = "HTTP from internet"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  # Permite HTTPS da internet
  ingress {
    description = "HTTPS from internet"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  # Permite todo tráfego de saída
  egress {
    description = "All outbound traffic"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "alb-security-group"
  }
}

# Security Group para EC2
resource "aws_security_group" "ec2" {
  name        = "ec2-sg"
  description = "Security group for EC2 instances"
  vpc_id      = aws_vpc.main.id

  # Permite tráfego apenas do ALB
  ingress {
    description     = "HTTP from ALB"
    from_port       = 8080
    to_port         = 8080
    protocol        = "tcp"
    security_groups = [aws_security_group.alb.id]
  }

  # Permite todo tráfego de saída
  egress {
    description = "All outbound traffic"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "ec2-security-group"
  }
}
```


```terraform
# Security Group para RDS
resource "aws_security_group" "rds" {
  name        = "rds-sg"
  description = "Security group for RDS database"
  vpc_id      = aws_vpc.main.id

  # Permite tráfego apenas das instâncias EC2
  ingress {
    description     = "MySQL from EC2"
    from_port       = 3306
    to_port         = 3306
    protocol        = "tcp"
    security_groups = [aws_security_group.ec2.id]
  }

  # Não permite tráfego de saída (banco não precisa iniciar conexões)
  tags = {
    Name = "rds-security-group"
  }
}
```

### 5. Camada 3: AWS WAF

**Arquivo `waf.tf`**:

```terraform
# ALB que recebe o tráfego da internet
resource "aws_lb" "main" {
  name               = "secure-alb"
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb.id]
  subnets            = aws_subnet.public[*].id
}

# Web ACL do WAF
resource "aws_wafv2_web_acl" "main" {
  name  = "secure-web-acl"
  scope = "REGIONAL"

  default_action {
    allow {}
  }

  # Regra 1: Rate limiting (2000 requisições por IP em 5 minutos)
  rule {
    name     = "rate-limit-rule"
    priority = 1

    action {
      block {}
    }

    statement {
      rate_based_statement {
        limit              = 2000
        aggregate_key_type = "IP"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "RateLimitRule"
      sampled_requests_enabled   = true
    }
  }

  # Regra 2: AWS Managed Rules - Core Rule Set
  rule {
    name     = "aws-managed-core-rules"
    priority = 2

    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        vendor_name = "AWS"
        name        = "AWSManagedRulesCommonRuleSet"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "AWSManagedCoreRules"
      sampled_requests_enabled   = true
    }
  }

  # Regra 3: SQL Injection Protection
  rule {
    name     = "sql-injection-protection"
    priority = 3

    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        vendor_name = "AWS"
        name        = "AWSManagedRulesSQLiRuleSet"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "SQLInjectionProtection"
      sampled_requests_enabled   = true
    }
  }

  # Regra 4: Bloqueio de IPs maliciosos conhecidos
  rule {
    name     = "block-known-bad-ips"
    priority = 4

    action {
      block {}
    }

    statement {
      ip_set_reference_statement {
        arn = aws_wafv2_ip_set.blocked_ips.arn
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "BlockedIPs"
      sampled_requests_enabled   = true
    }
  }

  visibility_config {
    cloudwatch_metrics_enabled = true
    metric_name                = "SecureWebACL"
    sampled_requests_enabled   = true
  }

  tags = {
    Name = "secure-web-acl"
  }
}

# IP Set para IPs bloqueados
resource "aws_wafv2_ip_set" "blocked_ips" {
  name               = "blocked-ips"
  scope              = "REGIONAL"
  ip_address_version = "IPV4"

  addresses = [
    "192.0.2.0/24",    # Exemplo de range bloqueado
    "198.51.100.0/24", # Exemplo de range bloqueado
  ]

  tags = {
    Name = "blocked-ips"
  }
}

# Associa WAF ao ALB
resource "aws_wafv2_web_acl_association" "alb" {
  resource_arn = aws_lb.main.arn
  web_acl_arn  = aws_wafv2_web_acl.main.arn
}
```


### 6. Camada 4: AWS Network Firewall

A política abaixo trabalha por exceção: só passa o que foi liberado. Ela usa avaliação em ordem estrita (`STRICT_ORDER`), em que as regras são lidas por prioridade e o que não casar com nenhuma é descartado.

**Arquivo `network_firewall.tf`**:

```terraform
# Política do Network Firewall
resource "aws_networkfirewall_firewall_policy" "main" {
  name = "secure-firewall-policy"

  firewall_policy {
    # Envia todo o tráfego para o motor stateful
    stateless_default_actions          = ["aws:forward_to_sfe"]
    stateless_fragment_default_actions = ["aws:forward_to_sfe"]

    stateful_engine_options {
      rule_order = "STRICT_ORDER"
    }

    # O que não foi liberado é descartado e registrado
    stateful_default_actions = [
      "aws:drop_established",
      "aws:alert_established"
    ]

    # 1º: assinaturas de ameaças mantidas pela AWS
    stateful_rule_group_reference {
      priority     = 10
      resource_arn = "arn:aws:network-firewall:us-east-1:aws-managed:stateful-rulegroup/ThreatSignaturesBotnetStrictOrder"
    }

    # 2º: domínios permitidos
    stateful_rule_group_reference {
      priority     = 20
      resource_arn = aws_networkfirewall_rule_group.allow_domains.arn
    }
  }

  tags = {
    Name = "secure-firewall-policy"
  }
}

# Rule Group: domínios permitidos
resource "aws_networkfirewall_rule_group" "allow_domains" {
  capacity = 100
  name     = "allow-trusted-domains"
  type     = "STATEFUL"

  rule_group {
    stateful_rule_options {
      rule_order = "STRICT_ORDER"
    }

    rules_source {
      rules_source_list {
        generated_rules_type = "ALLOWLIST"
        target_types         = ["HTTP_HOST", "TLS_SNI"]
        targets = [
          ".amazonaws.com",
          ".github.com",
          ".docker.io",
          "api.example.com"
        ]
      }
    }
  }

  tags = {
    Name = "allow-trusted-domains"
  }
}
```

O ponto no início do domínio inclui os subdomínios: `.github.com` libera `github.com` e `api.github.com`. Com uma lista de permitidos, não é preciso manter outra de bloqueados.

```terraform
# Network Firewall
resource "aws_networkfirewall_firewall" "main" {
  name                = "secure-network-firewall"
  firewall_policy_arn = aws_networkfirewall_firewall_policy.main.arn
  vpc_id              = aws_vpc.main.id

  dynamic "subnet_mapping" {
    for_each = aws_subnet.firewall
    content {
      subnet_id = subnet_mapping.value.id
    }
  }

  tags = {
    Name = "secure-network-firewall"
  }
}

# Logging para Network Firewall
resource "aws_cloudwatch_log_group" "firewall" {
  name              = "/aws/networkfirewall/secure-firewall"
  retention_in_days = 30

  tags = {
    Name = "firewall-logs"
  }
}

resource "aws_networkfirewall_logging_configuration" "main" {
  firewall_arn = aws_networkfirewall_firewall.main.arn

  logging_configuration {
    log_destination_config {
      log_destination = {
        logGroup = aws_cloudwatch_log_group.firewall.name
      }
      log_destination_type = "CloudWatchLogs"
      log_type             = "ALERT"
    }

    log_destination_config {
      log_destination = {
        logGroup = aws_cloudwatch_log_group.firewall.name
      }
      log_destination_type = "CloudWatchLogs"
      log_type             = "FLOW"
    }
  }
}
```


## Monitoramento e visibilidade

Segurança sem visibilidade é segurança cega. Vamos configurar VPC Flow Logs e CloudWatch para monitorar todo o tráfego.

### VPC Flow Logs

**Arquivo `flow_logs.tf`**:

```terraform
# IAM Role para Flow Logs
resource "aws_iam_role" "flow_logs" {
  name = "vpc-flow-logs-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = {
        Service = "vpc-flow-logs.amazonaws.com"
      }
      Action = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy" "flow_logs" {
  name = "vpc-flow-logs-policy"
  role = aws_iam_role.flow_logs.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = [
        "logs:CreateLogGroup",
        "logs:CreateLogStream",
        "logs:PutLogEvents",
        "logs:DescribeLogGroups",
        "logs:DescribeLogStreams"
      ]
      Resource = "*"
    }]
  })
}
```


```terraform
# CloudWatch Log Group para Flow Logs
resource "aws_cloudwatch_log_group" "flow_logs" {
  name              = "/aws/vpc/flow-logs"
  retention_in_days = 30

  tags = {
    Name = "vpc-flow-logs"
  }
}

# VPC Flow Logs
resource "aws_flow_log" "main" {
  vpc_id          = aws_vpc.main.id
  traffic_type    = "ALL"
  iam_role_arn    = aws_iam_role.flow_logs.arn
  log_destination = aws_cloudwatch_log_group.flow_logs.arn

  tags = {
    Name = "vpc-flow-logs"
  }
}
```

### Queries úteis para análise de logs

**CloudWatch Insights - Top 10 IPs rejeitados**:

```sql
fields @timestamp, srcAddr, dstAddr, dstPort, action
| filter action = "REJECT"
| stats count() as rejectedCount by srcAddr
| sort rejectedCount desc
| limit 10
```

**CloudWatch Insights - Tráfego por porta**:

```sql
fields @timestamp, srcAddr, dstAddr, dstPort, protocol
| stats count() as connectionCount by dstPort, protocol
| sort connectionCount desc
| limit 20
```

**CloudWatch Insights - Conexões suspeitas (múltiplas portas)**:

```sql
fields @timestamp, srcAddr, dstPort
| stats count_distinct(dstPort) as uniquePorts by srcAddr
| filter uniquePorts > 10
| sort uniquePorts desc
```


## Alertas e automação

Configure alertas para eventos críticos de segurança. O alerta de mudanças em Security Groups depende de um trail ativo no CloudTrail.

**Arquivo `alarms.tf`**:

```terraform
# SNS Topic para alertas
resource "aws_sns_topic" "security_alerts" {
  name = "security-alerts"

  tags = {
    Name = "security-alerts"
  }
}

resource "aws_sns_topic_subscription" "security_email" {
  topic_arn = aws_sns_topic.security_alerts.arn
  protocol  = "email"
  endpoint  = "security-team@example.com"
}

# Permite que CloudWatch e EventBridge publiquem no tópico
resource "aws_sns_topic_policy" "security_alerts" {
  arn = aws_sns_topic.security_alerts.arn

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = {
        Service = ["cloudwatch.amazonaws.com", "events.amazonaws.com"]
      }
      Action   = "sns:Publish"
      Resource = aws_sns_topic.security_alerts.arn
    }]
  })
}

# Métrica customizada: Conexões rejeitadas
resource "aws_cloudwatch_log_metric_filter" "rejected_connections" {
  name           = "RejectedConnections"
  log_group_name = aws_cloudwatch_log_group.flow_logs.name
  pattern        = "[version, account, eni, source, destination, srcport, destport, protocol, packets, bytes, windowstart, windowend, action=REJECT, flowlogstatus]"

  metric_transformation {
    name      = "RejectedConnectionCount"
    namespace = "VPC/Security"
    value     = "1"
  }
}

# Alarme: Muitas conexões rejeitadas
resource "aws_cloudwatch_metric_alarm" "high_rejected_connections" {
  alarm_name          = "high-rejected-connections"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "1"
  metric_name         = "RejectedConnectionCount"
  namespace           = "VPC/Security"
  period              = "300"
  statistic           = "Sum"
  threshold           = "100"
  alarm_description   = "Alerta quando há muitas conexões rejeitadas"
  alarm_actions       = [aws_sns_topic.security_alerts.arn]

  tags = {
    Name = "high-rejected-connections"
  }
}
```


```terraform
# Alarme: Bloqueios do WAF
resource "aws_cloudwatch_metric_alarm" "waf_blocked_requests" {
  alarm_name          = "waf-high-blocked-requests"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "BlockedRequests"
  namespace           = "AWS/WAFV2"
  period              = "300"
  statistic           = "Sum"
  threshold           = "1000"
  alarm_description   = "Alerta quando WAF bloqueia muitas requisições"
  alarm_actions       = [aws_sns_topic.security_alerts.arn]

  dimensions = {
    WebACL = aws_wafv2_web_acl.main.visibility_config[0].metric_name
    Region = "us-east-1"
    Rule   = "ALL"
  }

  tags = {
    Name = "waf-blocked-requests"
  }
}

# EventBridge Rule: Mudanças em Security Groups
resource "aws_cloudwatch_event_rule" "security_group_changes" {
  name        = "security-group-changes"
  description = "Detecta mudanças em Security Groups"

  event_pattern = jsonencode({
    source      = ["aws.ec2"]
    detail-type = ["AWS API Call via CloudTrail"]
    detail = {
      eventName = [
        "AuthorizeSecurityGroupIngress",
        "AuthorizeSecurityGroupEgress",
        "RevokeSecurityGroupIngress",
        "RevokeSecurityGroupEgress",
        "CreateSecurityGroup",
        "DeleteSecurityGroup"
      ]
    }
  })
}

resource "aws_cloudwatch_event_target" "security_group_changes" {
  rule      = aws_cloudwatch_event_rule.security_group_changes.name
  target_id = "SendToSNS"
  arn       = aws_sns_topic.security_alerts.arn
}
```


## Testes de validação

Depois de implementar, valide se tudo está funcionando corretamente.

Os testes 1, 2 e 4 rodam de dentro de uma instância na subnet privada.

### 1. Teste de Security Groups

```bash
# Com o Security Group da aplicação: deve conectar
nc -zv -w 5 <rds-endpoint> 3306

# Com outro Security Group: deve dar timeout
nc -zv -w 5 <rds-endpoint> 3306
```

### 2. Teste de NACL

```bash
# A NACL da subnet isolada só libera a porta 3306
nc -zv -w 5 <ip-do-rds> 22

# Deve dar timeout
```

NACLs e Security Groups descartam o pacote sem responder. Por isso o sintoma é timeout, e não "Connection refused". Se aparecer "Connection refused", o pacote chegou ao destino e não havia serviço naquela porta.

### 3. Teste de WAF

Rode apenas contra um ambiente seu:

```bash
# SQL Injection: deve retornar 403
curl -s -o /dev/null -w "%{http_code}\n" \
  -G "https://app.example.com/produtos" \
  --data-urlencode "id=1' OR '1'='1"

# Rate limiting: conta os códigos de resposta de 3000 requisições
seq 3000 | xargs -P 20 -I{} \
  curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/ \
  | sort | uniq -c
```

O bloqueio por volume não é imediato, porque o WAF avalia a contagem em intervalos. Se os 403 não aparecerem na primeira execução, repita em seguida.

### 4. Teste de Network Firewall

```bash
# Domínio fora da lista: a conexão não se completa
curl -m 10 https://example.com

# Domínio permitido: deve retornar 200
curl -s -o /dev/null -w "%{http_code}\n" https://api.github.com
```

Confira também o log group `/aws/networkfirewall/secure-firewall`. O domínio bloqueado deve aparecer lá. Se nada aparecer, o tráfego não está passando pelo firewall: revise as rotas da seção 2.

## Casos de uso

### Caso 1: Ataque de força bruta

**Problema**: Aplicação recebendo milhares de tentativas de login de IPs diferentes.

**Como as camadas ajudam**:
1. **WAF**: Rate limiting por IP, com um limite menor só para a rota de login
2. **WAF**: Regras gerenciadas de reputação de IP
3. **Security Group**: A aplicação só aceita conexões do ALB, então ninguém contorna o WAF
4. **NACL**: Bloqueio emergencial de um range específico

**Limite**: se cada IP fizer poucas tentativas, o rate limiting por IP não pega. Combine com MFA e bloqueio por conta na própria aplicação.

### Caso 2: Prevenção de exfiltração de dados

**Problema**: Instância comprometida tentando enviar dados para um servidor externo.

**Como as camadas ajudam**:
1. **Network Firewall**: Só os domínios permitidos passam
2. **Security Group**: Saída restrita aos serviços necessários
3. **VPC Flow Logs**: Registro das conexões para investigação
4. **CloudWatch Alarms**: Alerta de volume anormal

**Limite**: liberar `.amazonaws.com` libera também buckets S3 de outras contas. Para fechar essa porta, use um VPC Endpoint do S3 com uma política que só aceite os seus buckets.

### Caso 3: Proteção contra SQL Injection

**Problema**: Aplicação web vulnerável a SQL Injection.

**Como as camadas ajudam**:
1. **WAF**: Regras gerenciadas `AWSManagedRulesSQLiRuleSet`
2. **Security Group do RDS**: Acesso apenas a partir da aplicação
3. **Subnet isolada**: O banco não tem rota para a internet
4. **Logs do WAF**: Mostram o que foi bloqueado e por qual regra

**Limite**: o WAF reduz o risco, mas não corrige a aplicação. Consultas parametrizadas continuam obrigatórias.


## Erros comuns e como evitar

### 1. Security Groups muito permissivos

**Erro**:
```terraform
ingress {
  from_port   = 0
  to_port     = 0
  protocol    = "-1"
  cidr_blocks = ["0.0.0.0/0"]
}
```

**Correto**:
```terraform
ingress {
  from_port       = 8080
  to_port         = 8080
  protocol        = "tcp"
  security_groups = [aws_security_group.alb.id]
}
```

### 2. Esquecer portas efêmeras em NACLs

**Erro**: Bloquear portas efêmeras (1024-65535) na saída.

**Correto**: Permitir as portas efêmeras para o retorno das conexões. Na entrada, confira se essa faixa não libera junto a porta da sua aplicação, como vimos com a 8080:
```terraform
egress {
  protocol   = "tcp"
  rule_no    = 100
  action     = "allow"
  cidr_block = "0.0.0.0/0"
  from_port  = 1024
  to_port    = 65535
}
```

### 3. WAF sem rate limiting

**Erro**: Confiar apenas em regras de conteúdo.

**Correto**: Sempre incluir rate limiting:
```terraform
rule {
  name     = "rate-limit"
  priority = 1
  action {
    block {}
  }
  statement {
    rate_based_statement {
      limit              = 2000
      aggregate_key_type = "IP"
    }
  }
  # visibility_config omitido para encurtar o exemplo
}
```


### 4. Não monitorar logs

**Erro**: Implementar segurança mas não analisar logs.

**Correto**: Configure CloudWatch Insights e crie dashboards:
```terraform
resource "aws_cloudwatch_dashboard" "security" {
  dashboard_name = "security-overview"

  dashboard_body = jsonencode({
    widgets = [
      {
        type = "metric"
        properties = {
          metrics = [
            [
              "AWS/WAFV2", "BlockedRequests",
              "WebACL", aws_wafv2_web_acl.main.visibility_config[0].metric_name,
              "Region", "us-east-1",
              "Rule", "ALL"
            ],
            ["VPC/Security", "RejectedConnectionCount"]
          ]
          period = 300
          stat   = "Sum"
          region = "us-east-1"
          title  = "Security Events"
        }
      }
    ]
  })
}
```

### 5. Network Firewall sem logging

**Erro**: Não configurar logs do Network Firewall.

**Correto**: Sempre habilite ALERT e FLOW logs:
```terraform
logging_configuration {
  log_destination_config {
    log_destination = {
      logGroup = aws_cloudwatch_log_group.firewall.name
    }
    log_destination_type = "CloudWatchLogs"
    log_type             = "ALERT"
  }
  log_destination_config {
    log_destination = {
      logGroup = aws_cloudwatch_log_group.firewall.name
    }
    log_destination_type = "CloudWatchLogs"
    log_type             = "FLOW"
  }
}
```


### 6. Network Firewall sem rotas

**Erro**: Criar o firewall e deixar a subnet privada apontando direto para o NAT Gateway.

**Correto**: Apontar a rota padrão da subnet privada para o endpoint do firewall da mesma zona, e a rota de volta também, como na seção 2. Criar o firewall sozinho não muda o caminho do tráfego.


## Custos estimados

Valores de lista em us-east-1, consultados em janeiro de 2027, para a arquitetura deste artigo com duas zonas de disponibilidade e 730 horas por mês:

| Serviço | Custo mensal | Como é cobrado |
|---------|--------------|----------------|
| Security Groups | Gratuito | Sem custo adicional |
| Network ACLs | Gratuito | Sem custo adicional |
| Network Firewall | US$ 577 | US$ 0,395 por hora em cada um dos 2 endpoints, mais US$ 0,065 por GB |
| NAT Gateway | Sem custo no trecho do firewall | As horas e os GB que também passam pelo firewall são isentos |
| AWS WAF | US$ 7,30 | US$ 0,01 por hora por recurso protegido, mais US$ 0,60 por milhão de requisições |
| Logs | Depende do volume | Ingestão e armazenamento no CloudWatch Logs |

O valor do WAF já segue o modelo que vale a partir de 1º de fevereiro de 2027. Até 31 de janeiro, a cobrança é de US$ 5 por web ACL e US$ 1 por regra, o que dá US$ 9 com as quatro regras daqui, além das requisições.

**Total fixo**: cerca de US$ 585 por mês, antes de tráfego, logs e ALB. Quase tudo é o Network Firewall. Confira os preços atuais do [Network Firewall](https://aws.amazon.com/network-firewall/pricing/) e do [WAF](https://aws.amazon.com/waf/pricing/) antes de decidir.

**Dicas de economia**:
- Em ambientes pequenos, NAT Gateway com Security Groups restritos pode bastar. Você perde o filtro por domínio e as assinaturas de ameaças.
- Em ambientes com várias contas, centralize o firewall em uma VPC de inspeção em vez de criar um por VPC.
- Ajuste a retenção dos logs. Para guardar por mais tempo, envie os Flow Logs para o S3.

## Checklist de implementação

Antes de ir para produção, valide:

- [ ] Security Groups seguem princípio do menor privilégio
- [ ] NACLs têm regras de deny para IPs maliciosos conhecidos
- [ ] WAF tem rate limiting configurado
- [ ] WAF tem regras AWS Managed ativas
- [ ] Rotas de ida e de volta passam pelo Network Firewall
- [ ] Network Firewall tem lista de domínios permitidos
- [ ] VPC Flow Logs estão habilitados
- [ ] CloudWatch Alarms estão configurados
- [ ] SNS Topic para alertas está funcionando
- [ ] Logs têm retenção configurada
- [ ] Dashboard de segurança está criado
- [ ] Testes de validação foram executados
- [ ] Documentação está atualizada
- [ ] Runbook de resposta a incidentes existe


## Próximos passos

Depois de implementar a arquitetura base, considere:

### 1. Automação de resposta a incidentes

Use Lambda para responder automaticamente a eventos. Esta função recebe o evento de mudança em Security Group e remove regras que abrem portas administrativas ou de banco para a internet:

```python
import boto3

PORTAS_SENSIVEIS = {22, 3306, 3389, 5432}


def expoe_porta_sensivel(regra):
    aberta = (
        regra.get("CidrIpv4") == "0.0.0.0/0" or regra.get("CidrIpv6") == "::/0"
    )
    if regra["IsEgress"] or not aberta:
        return False
    if regra["IpProtocol"] == "-1":  # todas as portas
        return True
    return any(
        regra["FromPort"] <= porta <= regra["ToPort"] for porta in PORTAS_SENSIVEIS
    )


def lambda_handler(event, context):
    ec2 = boto3.client("ec2")
    sg_id = event["detail"]["requestParameters"]["groupId"]

    regras = ec2.describe_security_group_rules(
        Filters=[{"Name": "group-id", "Values": [sg_id]}]
    )["SecurityGroupRules"]
    remover = [
        regra["SecurityGroupRuleId"] for regra in regras if expoe_porta_sensivel(regra)
    ]

    if remover:
        ec2.revoke_security_group_ingress(
            GroupId=sg_id, SecurityGroupRuleIds=remover
        )

    return {"sg": sg_id, "removidas": remover}
```

Ligue a função apenas ao evento `AuthorizeSecurityGroupIngress`. Comece só registrando o que seria removido e ative a remoção depois de conferir, para não derrubar um acesso legítimo.

### 2. Integração com SIEM

Envie logs para ferramentas de análise:
- Splunk
- Elastic Stack
- AWS Security Hub
- Sumo Logic

### 3. Auditoria contínua

Use ferramentas como:
- **Prowler**: Auditoria de segurança da conta, que já mostrei [neste artigo](https://thiagoalexandria.com.br/descomplicando-a-seguranca-na-nuvem-com-prowler/)
- **Network Access Analyzer**: Encontra caminhos de rede que não deveriam existir
- **Reachability Analyzer**: Mostra se e por onde um recurso alcança outro

### 4. Compliance contínuo

Implemente AWS Config Rules para:
- Validar que Security Groups não têm 0.0.0.0/0
- Verificar que VPC Flow Logs estão habilitados
- Garantir que WAF está associado a todos os ALBs
- Confirmar que Network Firewall está ativo


## Conclusão

Segurança de rede na AWS não é um produto que você compra, é uma arquitetura que você constrói. A diferença entre ambientes seguros e ambientes vulneráveis está na forma como as camadas de proteção são combinadas e operadas.

Com a implementação que vimos neste artigo, você tem:

* **Defesa em profundidade**: Múltiplas camadas que se complementam
* **Visibilidade**: Logs e métricas do tráfego em cada camada
* **Alertas**: Aviso quando algo sai do esperado
* **Saída controlada**: Só os domínios permitidos alcançam a internet

Os principais pontos para lembrar:

1. **Security Groups** são a base do controle granular por recurso
2. **NACLs** protegem subnets inteiras e permitem regras de negação
3. **WAF** protege aplicações web contra ataques da camada 7
4. **Network Firewall** controla a saída por domínio, desde que as rotas passem por ele
5. **Monitoramento** é tão importante quanto a implementação

Comece com Security Groups e NACLs bem configurados. Adicione WAF se você tem aplicações web expostas. Considere Network Firewall quando precisar de controle granular de saída ou inspeção profunda de tráfego.

O importante é não deixar a segurança para depois. Cada dia sem proteção adequada é um dia de risco desnecessário.

Segurança é um processo contínuo, não um projeto com data de término.
