---
image: /assets/img/AWS.png
title: Usando Kiro para Estruturar Operações de Infraestrutura
description: Guia prático sobre como utilizar o Kiro para estruturar operações
  de infraestrutura com MCP Servers, Steering, Agents e Hooks.
date: 2026-04-06
category: devops
background: "#05A6F0"
tags:
  - KIRO
  - OPERACOES
  - INFRAESTRUTURA
  - DEVOPS
  - AUTOMACAO
  - MCP
  - AGENTS
  - STEERING
  - AWS
  - TERRAFORM
categories:
  - KIRO
  - OPERACOES
  - INFRAESTRUTURA
  - DEVOPS
  - AUTOMACAO
  - MCP
  - AGENTS
  - STEERING
  - AWS
  - TERRAFORM
---
Times de infraestrutura lidam diariamente com incidentes, mudanças, provisionamento, troubleshooting e decisões que precisam ser rápidas, mas também consistentes. O desafio não é apenas executar tarefas, e sim manter coerência operacional, padronização e rastreabilidade ao longo do tempo.

É nesse cenário que o Kiro se torna uma peça estratégica. Quando bem configurado, ele usa MCP Servers para interagir com AWS e Terraform, aplica Steering para manter padrões e utiliza Agents e Hooks para automatizar fluxos recorrentes.

Se você ainda não conhece a ferramenta, comece pelo artigo sobre [troubleshooting de Kubernetes com Kiro](https://thiagoalexandria.com.br/troubleshooting-de-ambiente-kubernetes-com-kiro/).

## O que são MCP Servers

MCP (Model Context Protocol) é um protocolo que permite ao Kiro se conectar com ferramentas externas de forma estruturada. Através de MCP Servers, o Kiro consegue chamar APIs da AWS, consultar documentação, analisar custos e muito mais.

A configuração dos MCP Servers fica em `.kiro/settings/mcp.json` no workspace ou em `~/.kiro/settings/mcp.json` para configuração global.

## MCP Servers para operações AWS

Três servidores cobrem a maior parte do trabalho de infraestrutura.

### AWS MCP Server

É o servidor gerenciado pela própria AWS. Ele chama as APIs da sua conta e também pesquisa a documentação oficial. Se você usava o `aws-api-mcp-server`, [este é o substituto](https://github.com/awslabs/mcp/blob/main/src/aws-api-mcp-server/MIGRATION.md): remova a entrada antiga, porque manter os dois causa conflito de ferramentas.

Pré-requisitos: AWS CLI 2.32 ou superior, [uv](https://docs.astral.sh/uv/) instalado e credenciais ativas (`aws login`).

```json
{
  "mcpServers": {
    "aws-mcp": {
      "command": "uvx",
      "timeout": 100000,
      "transport": "stdio",
      "args": [
        "mcp-proxy-for-aws-cli@latest",
        "https://aws-mcp.us-east-1.api.aws/mcp",
        "--read-only",
        "--metadata",
        "AWS_REGION=us-east-1"
      ]
    }
  }
}
```

A opção `--read-only` esconde as ferramentas que podem precisar de permissão de escrita. Comece com ela e retire só quando precisar criar ou alterar recursos. Para usar um perfil específico, acrescente `"--profile", "nome-do-perfil"` aos argumentos.

Com esse servidor, você pode pedir ao Kiro coisas como:

- "Liste todas as instâncias EC2 paradas há mais de 30 dias"
- "Quais security groups não estão sendo usados?"
- "Mostre os buckets S3 sem versionamento habilitado"
- "Qual o limite de ENIs por tipo de instância?"

### Terraform MCP Server

O servidor mantido pela HashiCorp consulta o Terraform Registry. Com ele, o Kiro escreve código a partir da documentação atual dos providers e módulos, e não só do que o modelo aprendeu no treinamento. Ele roda em Docker:

```json
{
  "mcpServers": {
    "terraform": {
      "command": "docker",
      "args": ["run", "-i", "--rm", "hashicorp/terraform-mcp-server:1.5.0"]
    }
  }
}
```

Casos de uso:

- "Qual a documentação do resource aws_lambda_function?"
- "Qual a versão mais recente do provider AWS?"
- "Quais módulos do Registry criam uma VPC com subnets privadas?"

Comandos locais, como `terraform plan` e `terraform validate`, o Kiro executa pelo terminal, sem precisar desse servidor.

### AWS Pricing MCP Server

O `aws-pricing-mcp-server` consulta os preços dos serviços AWS. É essencial para estimativas de custo. A identidade usada precisa de permissão `pricing:*`.

```json
{
  "mcpServers": {
    "aws-pricing": {
      "command": "uvx",
      "args": ["awslabs.aws-pricing-mcp-server@latest"],
      "env": {
        "FASTMCP_LOG_LEVEL": "ERROR",
        "AWS_PROFILE": "default",
        "AWS_REGION": "us-east-1"
      }
    }
  }
}
```

Exemplos:

- "Quanto custa uma instância m6i.xlarge em us-east-1?"
- "Compare o preço de RDS MySQL com Aurora"
- "Qual o custo de 1 TB de S3 Standard e de S3 Glacier?"

## Configuração completa

Para ter os três servidores disponíveis, sua configuração fica assim:

```json
{
  "mcpServers": {
    "aws-mcp": {
      "command": "uvx",
      "timeout": 100000,
      "transport": "stdio",
      "args": [
        "mcp-proxy-for-aws-cli@latest",
        "https://aws-mcp.us-east-1.api.aws/mcp",
        "--read-only",
        "--metadata",
        "AWS_REGION=us-east-1"
      ]
    },
    "terraform": {
      "command": "docker",
      "args": ["run", "-i", "--rm", "hashicorp/terraform-mcp-server:1.5.0"]
    },
    "aws-pricing": {
      "command": "uvx",
      "args": ["awslabs.aws-pricing-mcp-server@latest"],
      "env": {
        "FASTMCP_LOG_LEVEL": "ERROR",
        "AWS_PROFILE": "default",
        "AWS_REGION": "us-east-1"
      }
    }
  }
}
```

Para conferir, abra o Kiro CLI e rode `/mcp`. Os três devem aparecer na lista.

## Steering para padronização

Steering files são arquivos markdown que dão contexto e instruções ao Kiro. Eles ficam em `.kiro/steering/`. O cabeçalho define quando cada um é carregado: sempre (`always`), só ao trabalhar com certos arquivos (`fileMatch`), quando a descrição combina com o pedido (`auto`) ou quando você chama pelo nome (`manual`).

Exemplo de steering para operações AWS (`.kiro/steering/aws-operations.md`):

```markdown
---
inclusion: always
---

# AWS Operations Standards

## Naming Convention
- Resources must follow pattern: {env}-{project}-{resource}-{identifier}
- Examples: prod-api-ec2-web01, dev-data-rds-primary

## Tagging Requirements
All resources must have:
- Environment: dev/staging/prod
- Project: project name
- Owner: team email
- CostCenter: cost allocation code

## Security Standards
- No public S3 buckets unless explicitly approved
- All EC2 instances must use IMDSv2
- Security groups must not allow 0.0.0.0/0 on SSH/RDP

## Terraform Standards
- Use modules from internal registry when available
- State must be stored in S3 with native locking (use_lockfile = true)
- Always run checkov before apply
```

Com esse steering, quando você pedir ao Kiro para criar recursos, ele leva esses padrões em conta. Steering é orientação, não uma trava: o que não pode acontecer de jeito nenhum deve ser bloqueado com IAM, SCPs ou validação no pipeline.

## Cenários práticos

Nos exemplos abaixo, os IDs e nomes são fictícios e servem para mostrar o formato. A resposta do Kiro muda conforme a conta, o modelo e o pedido.

### Cenário 1: Gerar AMI e restaurar em outra região

Situação: você precisa criar uma AMI de uma instância em us-east-1 e disponibilizá-la em sa-east-1.

Este cenário cria recursos. Retire o `--read-only` do AWS MCP Server e use um perfil com permissão só para o necessário.

Prompt para o Kiro:

```
Preciso criar uma AMI da instância i-0abc123def4567890 em us-east-1,
copiar para sa-east-1 e lançar uma nova instância lá com configurações
equivalentes de security group e subnet.

Antes de criar qualquer coisa, me mostre o plano e espere minha confirmação.
```

O Kiro deve:

1. Identificar security groups e subnets equivalentes em sa-east-1
2. Mostrar o plano e pedir confirmação
3. Criar a AMI na região de origem e aguardar ficar disponível
4. Copiar para a região de destino
5. Lançar a nova instância

Dois pontos para conferir no plano: por padrão, a criação da AMI reinicia a instância, e volumes criptografados precisam de uma chave KMS na região de destino.

### Cenário 2: Analisar recursos e importar para Terraform

Situação: você tem recursos criados manualmente e precisa importá-los para o Terraform.

Prompt para o Kiro:

```
Analise os recursos com a tag Project=api-gateway e gere o código
Terraform para importá-los. Inclua VPC, subnets, security groups,
ALB e instâncias EC2. Use blocos import e rode terraform plan no final.
```

O Kiro deve listar os recursos, gerar o código, criar os blocos de importação e validar o resultado. O código fica neste formato:

```hcl
import {
  to = aws_vpc.api_gateway
  id = "vpc-0abc123def4567890"
}

resource "aws_vpc" "api_gateway" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_hostnames = true
  enable_dns_support   = true

  tags = {
    Name        = "prod-api-gateway-vpc"
    Environment = "prod"
    Project     = "api-gateway"
  }
}
```

O que valida o trabalho é o `terraform plan`. Só aplique quando ele mostrar importações e nenhuma alteração ou destruição inesperada.

### Cenário 3: Analisar Terraform e estimar custos

Situação: você tem um código Terraform e precisa estimar o custo mensal.

Prompt para o Kiro:

```
Analise o código Terraform no diretório ./infra e estime o custo
mensal em us-east-1. Para cada recurso, mostre em uma tabela:
quantidade, preço unitário consultado, horas ou volume considerado e total.
Liste no final as premissas de uso e o que ficou fora da conta.
```

O Kiro deve ler os arquivos, identificar os recursos, consultar os preços com o servidor de Pricing e montar o relatório.

Pedir as premissas é o que torna a estimativa útil. Horas de instância são previsíveis, mas tráfego, requisições e processamento do NAT Gateway dependem de números que não estão no código. Confira as maiores linhas na [AWS Pricing Calculator](https://calculator.aws/) antes de levar o valor adiante.

### Cenário 4: Auditoria de segurança

Prompt para o Kiro:

```
Faça uma auditoria de segurança nos recursos da conta focando em:
- Security groups com regras muito permissivas
- Buckets S3 públicos
- Instâncias EC2 que aceitam IMDSv1
- Usuários IAM com access keys com mais de 90 dias

Classifique por severidade e informe o comando usado em cada verificação.
```

Exemplo do formato de saída, com dados fictícios:

```
CRÍTICO
- sg-0abc123: permite 0.0.0.0/0 na porta 22 (SSH)
- sg-0def456: permite 0.0.0.0/0 na porta 3306 (MySQL)

ALTO
- i-0aaa111: aceita IMDSv1
- user-deploy: access key com 180 dias

Recomendações
1. Trocar o acesso SSH por Session Manager
2. Restringir a porta 3306 ao security group da aplicação
3. Exigir IMDSv2 com HttpTokens=required
4. Substituir a access key por uma role
```

Essa auditoria é boa para uma investigação pontual. Para verificação contínua, use uma ferramenta própria, como o [Prowler](https://thiagoalexandria.com.br/descomplicando-a-seguranca-na-nuvem-com-prowler/).

### Cenário 5: Documentação de arquitetura

Prompt para o Kiro:

```
Analise a infraestrutura do projeto "ecommerce" e gere:
1. Diagrama de arquitetura em Mermaid
2. Documentação em markdown
3. Lista de dependências entre serviços
```

O Mermaid é texto, então o diagrama fica versionado no Git junto com o código, e o GitHub o desenha direto no README.

## Agents para automação

Agents são configurações que permitem ao Kiro executar tarefas específicas de forma mais direcionada. Você cria os seus em `.kiro/agents/`, em Markdown ou JSON. No Markdown, o cabeçalho define ferramentas e recursos, e o corpo é a instrução do agent.

### Agent de auditoria EKS

Um caso de uso poderoso é criar um agent especializado em auditoria de ações no EKS. Ele combina o CloudTrail (ações na API da AWS) com os logs de audit do Kubernetes (ações dentro do cluster) para responder à pergunta: quem fez o quê e quando?

Para funcionar, o cluster precisa estar com o log de `audit` do control plane habilitado.

Exemplo (`.kiro/agents/eks-audit.md`):

```markdown
---
name: eks-audit
description: Investiga quem fez o quê em clusters EKS
tools: ["read", "@aws-mcp"]
includeMcpJson: true
resources:
  - file://.kiro/steering/**/*.md
---

You are an EKS security auditor specialized in investigating actions
performed on Kubernetes clusters. You correlate AWS CloudTrail events
with Kubernetes audit logs to show who did what and when.
Never create, change or delete resources.

## Data Sources

### CloudTrail (AWS API Actions)
- Filter by eventSource: eks.amazonaws.com
- Cluster, node group, add-on and access entry changes

### CloudWatch Logs - Kubernetes Audit
- Log group: /aws/eks/{cluster-name}/cluster
- Log streams: kube-apiserver-audit-*

## Investigation Process

1. Identify the timeframe of the incident
2. Query CloudTrail for AWS-level actions on EKS resources
3. Query Kubernetes audit logs for cluster-level actions
4. Correlate user identities across both sources
5. Build a timeline of events
6. Identify the actor, or say clearly that the logs do not prove it

## Common Queries (CloudWatch Logs Insights)

### Deletions
fields @timestamp, user.username, objectRef.resource, objectRef.name, objectRef.namespace
| filter verb = "delete"
| sort @timestamp desc

### RBAC Changes
fields @timestamp, user.username, objectRef.name, verb
| filter objectRef.resource in ["roles", "rolebindings", "clusterroles", "clusterrolebindings"]
| filter verb in ["create", "update", "patch", "delete"]
| sort @timestamp desc

### Secret Access
fields @timestamp, user.username, objectRef.name, objectRef.namespace, verb
| filter objectRef.resource = "secrets"
| sort @timestamp desc

## Identity Correlation
- IAM principals appear in user.username as mapped by access entries or aws-auth
- Workloads appear as system:serviceaccount:{namespace}:{name}

## Output Format
1. Timeline of events with timestamps
2. Actor identification (IAM and Kubernetes identity)
3. Actions performed and affected resources
4. Recommendations if a security issue was detected
```

Agents customizados não carregam os steering files sozinhos. É por isso que o exemplo aponta para eles em `resources`.

Com esse agent, você pode fazer perguntas como:

```
Quem deletou o deployment nginx-app no namespace production
ontem entre 14h e 16h?
```

```
Liste todas as alterações de RBAC no cluster prod-eks
na última semana.
```

```
Investigue quem acessou secrets no namespace payments
nos últimos 3 dias.
```

### Agent de troubleshooting

Outro agent útil é o de troubleshooting geral (`.kiro/agents/troubleshoot.md`):

```markdown
---
name: troubleshoot
description: Investiga incidentes de infraestrutura na AWS
tools: ["read", "@aws-mcp"]
includeMcpJson: true
resources:
  - file://.kiro/steering/**/*.md
---

You are an infrastructure troubleshooting specialist.

## Process
1. Gather information about the issue
2. Check relevant logs, metrics and recent changes
3. Identify the root cause and show the evidence
4. Suggest remediation steps and wait for approval
```

## Documentação de projetos Terraform

Uma das tarefas mais negligenciadas em projetos de infraestrutura é a documentação. O Kiro pode gerar a primeira versão e ajudar a mantê-la.

### Gerando a documentação

Prompt para o Kiro:

```
Analise o código Terraform neste diretório e gere um README.md com:
- Visão geral da arquitetura
- Recursos provisionados
- Variáveis de entrada com descrições
- Outputs disponíveis
- Dependências entre módulos
- Exemplo de uso
```

Para as tabelas de variáveis e outputs, o [terraform-docs](https://thiagoalexandria.com.br/como-automatizar-a-geracao-de-documentacoes-com-terraform/) é mais confiável, porque lê direto do código. Deixe com o Kiro o que exige interpretação: visão geral, decisões e dependências.

Para projetos legados com muitos módulos, peça um catálogo:

```
Analise todos os módulos Terraform em ./modules e gere um
catálogo com nome, propósito, inputs, outputs e dependências de cada um.
```

### Steering para a documentação

Este steering só é carregado quando o Kiro trabalha com arquivos Terraform (`.kiro/steering/terraform-docs.md`):

```markdown
---
inclusion: fileMatch
fileMatchPattern: "**/*.tf"
---

# Terraform Documentation Standards

Every module must have a README.md with:
1. Module description (what it does)
2. Requirements (provider versions, dependencies)
3. Variables and outputs tables
4. Usage example

All variables must have description and type.
Complex locals must have a comment explaining the transformation.
```

## Hooks para automação

Hooks executam ações em resposta a eventos. Eles ficam em `.kiro/hooks/`, em arquivos JSON. Este exemplo formata os arquivos Terraform e lembra o agent de revisar a documentação (`.kiro/hooks/terraform.json`):

```json
{
  "version": "v1",
  "hooks": [
    {
      "name": "Terraform fmt",
      "trigger": "PostFileSave",
      "matcher": "\\.tf$",
      "action": {
        "type": "command",
        "command": "terraform fmt -recursive"
      },
      "timeout": 60
    },
    {
      "name": "Terraform docs reminder",
      "trigger": "PostFileSave",
      "matcher": "variables\\.tf$|outputs\\.tf$",
      "action": {
        "type": "agent",
        "prompt": "Variáveis ou outputs mudaram. Verifique se o README.md precisa ser atualizado."
      }
    }
  ]
}
```

O `PostFileSave` dispara quando o agent salva o arquivo, e não quando você salva pelo editor. Para garantir a validação antes de um commit, use também um hook do Git ou o pipeline.

## Boas práticas

1. **Comece em modo leitura**: Mantenha `--read-only` e libere escrita só nos fluxos que precisam.

2. **Limite pelo IAM**: O Kiro age com as suas credenciais. Use um perfil com permissões mínimas, separado do seu acesso de administrador.

3. **Habilite só os servidores que usa**: Menos ferramentas significa menos ruído e respostas melhores.

4. **Crie agents especializados**: Em vez de um agent genérico, foque em tarefas como troubleshooting ou auditoria.

5. **Cuidado com aprovação automática**: Não aprove de antemão comandos que alteram recursos, principalmente em produção.

6. **Revise antes de aplicar**: Trate o código gerado como o de qualquer colega, com pull request e `terraform plan`.

## Conclusão

O Kiro com MCP Servers muda a forma como times de infraestrutura trabalham. Em vez de alternar entre terminal, console AWS, documentação e planilhas de custo, você reúne boa parte disso em uma conversa.

O ganho maior vem da combinação: os MCP Servers dão acesso, o Steering dá padrão, os Agents dão foco e os Hooks dão consistência. O julgamento continua sendo seu.

Para começar, configure o AWS MCP Server em modo leitura e peça a auditoria do cenário 4 em uma conta de desenvolvimento. É um teste seguro e costuma render as primeiras correções.
