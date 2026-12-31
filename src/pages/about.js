import React from "react"
import { Link } from "gatsby"

import Layout from "../components/Layout"
import Seo from "../components/Seo"
import { social } from "../data/social"

const livelo = [
  {
    role: "Staff Infrastructure Engineer",
    period: "desde setembro de 2025",
  },
  {
    role: "Especialista de Infraestrutura",
    period: "abril de 2024 a setembro de 2025",
  },
  {
    role: "Analista de Infraestrutura Sênior",
    period: "junho de 2022 a abril de 2024",
  },
]

const AboutPage = () => (
  <Layout>
    <div className="page prose">
      <h1>Sobre mim</h1>
      <p>
        Sou Thiago Alexandria, de João Pessoa, Paraíba. Trabalho como{" "}
        <strong>Staff Infrastructure Engineer na Livelo</strong>, sou{" "}
        <strong>AWS Community Builder</strong> e lidero o{" "}
        <strong>AWS User Group João Pessoa</strong>.
      </p>
      <p>
        No dia a dia cuido de plataforma AWS em escala: Kubernetes com EKS,
        Terraform, governança de contas, CI/CD com GitOps, observabilidade e
        FinOps. Também trabalho com plataformas internas para desenvolvedores e
        com IA aplicada à engenharia de plataforma.
      </p>

      <h2>Trajetória</h2>
      <p>
        Comecei no suporte e na administração de servidores Linux,
        principalmente CentOS. Passei por empresas como{" "}
        <strong>HostDime</strong>, <strong>CI&amp;T</strong> e{" "}
        <strong>Dock</strong> e estou na <strong>Livelo</strong> desde junho de
        2022:
      </p>
      <ul>
        {livelo.map(({ role, period }) => (
          <li key={role}>
            <strong>{role}</strong>, {period}
          </li>
        ))}
      </ul>
      <p>Alguns trabalhos de que me orgulho:</p>
      <ul>
        <li>
          <strong>Migração para a AWS:</strong> ajudei a levar a infraestrutura
          da Livelo de um datacenter tradicional para a nuvem.
        </li>
        <li>
          <strong>Criação de contas AWS:</strong> automatizei o processo, e o
          onboarding de novos projetos caiu de semanas para dias.
        </li>
        <li>
          <strong>Crossplane:</strong> com ele, os desenvolvedores pedem
          recursos de nuvem direto nos values dos charts de suas aplicações.
        </li>
      </ul>

      <h2>Formação e certificações</h2>
      <p>
        Sou bacharel em Ciência da Computação pelo Centro Universitário de João
        Pessoa. Entre as certificações, contei aqui no blog como me preparei
        para duas:
      </p>
      <ul>
        <li>
          <Link to="/como-me-preparei-para-a-aws-devops-engineer-professional/">
            AWS Certified DevOps Engineer – Professional
          </Link>
        </li>
        <li>
          <Link to="/aws-security-specialty-scs-c02/">
            AWS Certified Security – Specialty
          </Link>
        </li>
      </ul>
      <p>
        A lista completa está no{" "}
        <a href="https://www.credly.com/users/thiago-oliveira-alexandria">
          Credly
        </a>
        .
      </p>

      <h2>Comunidade e mentoria</h2>
      <p>
        Lidero o AWS User Group João Pessoa e já apoiei, por meio da Pactera, a
        tradução de páginas da documentação da AWS.
      </p>
      <p>
        Escrevo neste blog desde 2020 para compartilhar em português o que
        aprendo. Desde 2024 também faço mentoria, inclusive pela plataforma
        Super Prof, com quem quer entrar na área de tecnologia.
      </p>

      <h2>Tecnologias</h2>
      <ul>
        <li>
          <strong>Nuvem:</strong> AWS (EKS, IAM, Lambda, RDS, S3), governança
          multi-conta e FinOps
        </li>
        <li>
          <strong>Containers:</strong> Kubernetes, Docker, Helm e Istio
        </li>
        <li>
          <strong>Infraestrutura como código:</strong> Terraform, Crossplane,
          CloudFormation e Ansible
        </li>
        <li>
          <strong>CI/CD e GitOps:</strong> ArgoCD, GitLab e Jenkins
        </li>
        <li>
          <strong>Observabilidade e SRE:</strong> Prometheus, Grafana, Datadog,
          New Relic e Splunk
        </li>
        <li>
          <strong>Linguagens e sistemas:</strong> Python, Bash, Go e Linux
        </li>
      </ul>

      <h2>Contato</h2>
      <p>
        Quer trocar uma ideia, falar de um projeto ou de mentoria? Me chame por
        uma das redes:
      </p>
      <ul>
        {social.map(({ label, url }) => (
          <li key={url}>
            <a href={url}>{label}</a>
          </li>
        ))}
      </ul>
    </div>
  </Layout>
)

export const Head = ({ location }) => (
  <Seo
    title="Sobre mim"
    description="Thiago Alexandria, Staff Infrastructure Engineer na Livelo e AWS Community Builder: trajetória, certificações, tecnologias e contato."
    pathname={location.pathname}
  />
)

export default AboutPage
