// Posts que devem ser lidos em ordem. A primeira série aparece na home.
// O build falha se algum slug não existir.
exports.series = [
  {
    id: "amazon-eks",
    title: "Amazon EKS do início ao Auto Mode",
    posts: [
      "/amazon-eks-arquitetura-e-primeiros-passos/",
      "/revolucionando-auto-scaling-no-eks-com-karpenter/",
      "/simplificando-o-kubernetes-com-amazon-eks-auto-mode/",
    ],
  },
  {
    id: "aplicacoes-em-producao",
    title: "Aplicações em produção na AWS",
    posts: [
      "/como-arquitetar-aplicacoes-em-producao-na-aws/",
      "/como-arquitetar-aplicacoes-em-producao-na-aws-parte-2/",
    ],
  },
  {
    id: "terraform-condicoes",
    title: "Condições customizadas no Terraform",
    posts: [
      "/terraform-condicoes-customizadas-parte-1/",
      "/terraform-condicoes-customizadas-parte-2/",
      "/terraform-condicoes-customizadas-parte-3/",
    ],
  },
  {
    id: "atlantis",
    title: "Terraform com Atlantis",
    posts: [
      "/introdução-a-terraform-com-atlantis/",
      "/atlantis-com-workflow-personalizado/",
    ],
  },
  {
    id: "nginx",
    title: "Desmistificando o Nginx",
    posts: ["/desmistificando-o-nginx/", "/desmistificando-o-nginx-parte-2/"],
  },
]
