// O site usava gatsby-plugin-offline, que guardava as páginas no navegador e
// mostrava a versão antiga na primeira visita depois de um deploy.
// Este arquivo substitui o service worker antigo: apaga o cache, se remove e
// recarrega as abas abertas. Não apague: quem visitou o site antes desta
// mudança ainda precisa dele para se livrar da versão guardada.
self.addEventListener("install", () => self.skipWaiting())

self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.map(key => caches.delete(key)))
      await self.registration.unregister()
      const tabs = await self.clients.matchAll({ type: "window" })
      tabs.forEach(tab => tab.navigate(tab.url))
    })()
  )
})
