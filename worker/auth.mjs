// Only the previously enrolled Supabase administrator can sign in.
// Only the short-lived access token is kept in an HttpOnly cookie.
const sessionName='__Host-devsuzon';
const authPath='/admin/login';
const logoutPath='/admin/logout';
const logoLink='<a class="logo" href="/"><img src="/assets/mark.svg" alt="" width="27" height="34">DevSuzon</a>';
function loginScreen(next,message='',status=200) {
  return page('Admin sign in',`<div class="auth-wrap">
    ${logoLink}
    <form action="/admin/login" method="post" class="auth-form">
      <div class="admin-kicker">Portfolio admin</div>
      <h1>Welcome back<span>.</span></h1>
      <p>Sign in to manage inquiries, your contact form and Google notifications.</p>
      ${message?`<p class="alert" role="alert">${escapeHTML(message)}</p>`:''}
      <input type="hidden" name="next" value="${next}">
      <label for="email">Email address</label>
      <input required type="email" name="email" id="email" autocomplete="username" maxlength="254" autocapitalize="none" spellcheck="false">
      <label for="password">Password</label>
      <input required type="password" id="password" name="password" autocomplete="current-password" maxlength="72">
      <button class="button primary">Sign in</button>
    </form>
    <a class="return" href="/">Back to portfolio</a>
  </div>`,status,true);
}
function sessionRedirect(path,token='',seconds=0) {
  const response=redirectAdmin(path);
  response.headers.set('Set-Cookie',`${sessionName}=${token}; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=${seconds}`);
  return response;
}
function authFetch(env,path,{token,body}={}) {
  const headers={apikey:env.SUPABASE_PUBLISHABLE_KEY};
  if (token) headers.Authorization='Bearer '+token;
  if (body) headers['Content-Type']='application/json';
  return fetch(env.SUPABASE_URL+path,{
    method:body?'POST':'GET', headers, body:body?JSON.stringify(body):undefined,
    signal:AbortSignal.timeout(6500),redirect:'error'
  });
}
function verifiedOwner(user,env,state) {
  return !!user?.id && state?.id===user.id && user.email_confirmed_at &&
    !user.is_anonymous && user.email?.toLowerCase()===env.INBOX_OWNER_EMAIL.toLowerCase() &&
    user.app_metadata?.devsuzon_admin===true;
}
async function sessionFingerprint(token) {
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}
async function adminAuth(request,env,url) {
  const login=url.pathname===authPath, logout=url.pathname===logoutPath;
  const post=request.method==='POST';
  const target=path=>adminSections.some(([href])=>href===path)?path:'/admin';
  if (logout && !post) return new Response('Method not allowed',{status:405,headers:noStore});
  const token=request.headers.get('cookie')?.split(';').map(x=>x.trim())
    .find(x=>x.startsWith(sessionName+'='))?.slice(sessionName.length+1);
  const signedOut=()=>{
    if (logout) return sessionRedirect(authPath);
    if (post) return new Response('Sign in before making changes.',{status:401,headers:noStore});
    if (!login) return redirectAdmin(authPath+'?next='+encodeURIComponent(url.pathname));
    return loginScreen(target(url.searchParams.get('next')));
  };
  if (!token && !(login && post)) return signedOut();
  const {value:state}=await database(env,'read',{key:'admin'});
  if (!state?.id) throw new Error('Admin unavailable');
  if (login && post) {
    const form=new URLSearchParams(await request.text());
    const next=target(form.get('next'));
    const fail=(message,status)=>loginScreen(next,message,status);
    const denied=()=>fail('Check your email address and password and try again.',401);
    const email=form.get('email')?.trim().toLowerCase();
    const password=form.get('password');
    if (email!==env.INBOX_OWNER_EMAIL.toLowerCase() || !password ||
        new TextEncoder().encode(password).length>72 || form.get('mode')==='setup') return denied();
    const body={email,password};
    const response=await authFetch(env,'/auth/v1/token?grant_type=password',{body});
    if (response.status===429) return fail('Too many attempts. Please wait a few minutes and try again.',429);
    if (response.status>=500) throw new Error('Authentication unavailable');
    if (!response.ok) return denied();
    const {user,access_token:token,expires_in:expires}=await response.json();
    if (!verifiedOwner(user,env,state) || !token || !Number.isInteger(expires) || expires<=0)
      return denied();
    const seconds=Math.min(3600,expires);
    // Keep a single active session. A new login invalidates the previous cookie.
    await database(env,'save',{key:'admin',value:{
      id:user.id,session:await sessionFingerprint(token),until:Date.now()+seconds*1000
    }});
    return sessionRedirect(next,token,seconds);
  }
  const matches=token && state?.session && state.session===await sessionFingerprint(token);
  if (logout) {
    if (matches) {
      await database(env,'save',{key:'admin',value:{id:state.id}});
      // Invalidate locally first, even if the remote session has already expired.
      await authFetch(env,'/auth/v1/logout?scope=local',{token,body:{}}).catch(()=>{});
    }
    return sessionRedirect(authPath);
  }
  if (matches && state.until>Date.now()) {
    const response=await authFetch(env,'/auth/v1/user',{token});
    if (response.status>=500) throw new Error('Authentication unavailable');
    if (response.ok && verifiedOwner(await response.json(),env,state))
      return login?redirectAdmin(target(url.searchParams.get('next'))):null;
  }
  return signedOut();
}
