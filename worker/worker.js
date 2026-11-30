// Worker de Cloudflare: permite que el panel /admin inicie sesión con GitHub.
// Variables secretas que hay que configurar en el Worker:
//   GITHUB_CLIENT_ID y GITHUB_CLIENT_SECRET (de la OAuth App de GitHub)
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/auth") {
      const u = new URL("https://github.com/login/oauth/authorize");
      u.searchParams.set("client_id", env.GITHUB_CLIENT_ID);
      u.searchParams.set("redirect_uri", url.origin + "/callback");
      u.searchParams.set("scope", "repo,user");
      u.searchParams.set("state", crypto.randomUUID());
      return Response.redirect(u.toString(), 302);
    }

    if (url.pathname === "/callback") {
      const code = url.searchParams.get("code");
      if (!code) return new Response("Falta el código de GitHub", { status: 400 });

      const r = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code })
      });
      const data = await r.json();
      if (!data.access_token) return new Response("No se pudo iniciar sesión", { status: 400 });

      const token = JSON.stringify({ token: data.access_token, provider: "github" });
      const html = `<!doctype html><html><body><script>
        function recibe(e) {
          window.opener.postMessage("authorization:github:success:" + ${JSON.stringify(token)}, e.origin);
          window.removeEventListener("message", recibe, false);
        }
        window.addEventListener("message", recibe, false);
        window.opener.postMessage("authorizing:github", "*");
      </script></body></html>`;
      return new Response(html, { headers: { "Content-Type": "text/html;charset=utf-8" } });
    }

    return new Response("OK", { status: 200 });
  }
};
