const accountHost = 'https://accounts.nvaplay.es'
const callbacks = {
  play: ['https://nvaplay.es/', 'https://www.nvaplay.es/', 'https://pauescobedo.github.io/nvaplay/', 'https://beta.cntplay.es/'],
  script: ['https://pauescobedo.github.io/nva-script/', 'http://127.0.0.1:4187/'],
}
                                     
                                                                                     

const toHex = (bytes            ) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
const nonce = () => toHex(crypto.getRandomValues(new Uint8Array(32)))
const sha256 = async (value        ) => toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))))
const validCode = (value         )                  => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)

export function createNvaSharedSession(app, timeoutSignal = ms => AbortSignal.timeout(ms)) {
  const key = `nva-shared:${app}`
  const flowKey = `${key}:accounts:flow`
  const probeKey = `${key}:accounts:probe`
  const signOutKey = `${key}:signed-out`
  const checkedKey = `${key}:accounts:checked`
  const callback = window.location.origin + window.location.pathname
  const allowed = callbacks[app].includes(callback)

  const inline = app==='play' && ['https://nvaplay.es/','https://www.nvaplay.es/'].includes(callback)
  async function exchange(route, values) {
    const url=new URL('/auth/nva/'+route,accountHost)
    url.search=new URLSearchParams({app,return:callback,state:nonce(),inline:'1',...values})
    const response=await fetch(url,{credentials:'include',cache:'no-store',redirect:'error',signal:timeoutSignal(4500)})
    const data=await response.json()
    if(validCode(data.probe))sessionStorage.setItem(probeKey,data.probe)
    sessionStorage.setItem(checkedKey,String(Date.now()))
    return data
  }
  const navigate = (route        , flow      , values                        ) => {
    sessionStorage.setItem(flowKey, JSON.stringify(flow))
    const url = new URL(`/auth/nva/${route}`, accountHost)
    url.search = new URLSearchParams({ app, return: callback, state: flow.state, ...values }).toString()
    window.location.replace(url.href)
  }

  return {
    async resume   (redeem                                                ) {
      if(inline&&!location.hash.startsWith('#nva-sso=')){
        try{
          if(localStorage.getItem(signOutKey)||localStorage.getItem('nva-account-token')||sessionStorage.getItem('nva-account-token'))return {handled:false}
          const verifier=nonce()
          const data=await exchange('continue',{bind:'0',challenge:await sha256(verifier)})
          const session=data.status==='code'&&validCode(data.code)?await redeem(data.code,verifier):null
          return {handled:true,status:data.status,session}
        }catch{return {handled:true,status:'unavailable'}}
      }
      if (!allowed || !location.hash.startsWith('#nva-sso=')) return { handled: false }         
      const params = new URLSearchParams(location.hash.slice(1))
      let flow              = null
      try {
        flow = JSON.parse(sessionStorage.getItem(flowKey) ?? 'null')               
        sessionStorage.removeItem(flowKey)
      } catch { /* Leave the regular login available. */ }
      const expected = flow && flow.state === params.get('nva-sso') && validCode(flow.state)
      const destination = expected && flow?.returnTo ? new URL(flow.returnTo, callback) : new URL(callback)
      history.replaceState(history.state, '', destination.origin === location.origin ? destination.href : callback)
      if (!expected) return { handled: true }         
      try { sessionStorage.setItem(checkedKey, String(Date.now())) } catch { /* Optional on restricted browsers. */ }
      const probe = params.get('probe')
      if (validCode(probe)) {
        try { sessionStorage.setItem(probeKey, probe) } catch { /* Optional on restricted browsers. */ }
      }
      const status = params.get('status')
      const publish = flow?.publish
      const code = params.get('code')
      if (status === 'code' && validCode(code) && validCode(flow?.verifier)) {
        try { return { handled: true, session: await redeem(code, flow.verifier), status }          }
        catch { return { handled: true, status: 'unavailable' }          }
      }
      return { handled: true, status, publish }         
    },

    async check(authenticated         , publish = false) {
      if (!allowed) return false
      try {
        if (!authenticated && localStorage.getItem(signOutKey)) return false
        const lastCheck = Number(sessionStorage.getItem(checkedKey))
        if (authenticated && !publish && Date.now() - lastCheck < 60 * 60 * 1000) return false
        if(inline){
          const result=await exchange('continue',{bind:'1',challenge:await sha256(nonce())})
          return result.status==='missing'?'missing':false
        }
        const response = await fetch(`${accountHost}/auth/nva/status`, { cache: 'no-store', signal: timeoutSignal(2200) })
        if (!response.ok || !(await response.json()).sso) return false
        const verifier = nonce()
        navigate('continue', { state: nonce(), returnTo: location.href, verifier, publish }, {
          challenge: await sha256(verifier), bind: authenticated ? '1' : '0',
        })
        return true
      } catch { return false }
    },

    async share(prepare                                                 , explicit = false) {
      if (!allowed) return false
      try {
        if (explicit) localStorage.removeItem(signOutKey)
        if(inline&&!validCode(sessionStorage.getItem(probeKey)))await exchange('continue',{bind:'1',challenge:await sha256(nonce())})
        const probe = sessionStorage.getItem(probeKey)
        if (!validCode(probe)) return explicit && !inline ? this.check(true, true) : false
        const signIn = await prepare(probe)
        if (!validCode(signIn.ticket)) return false
        if(inline){await exchange('bind',{ticket:signIn.ticket});return false}
        navigate('bind', { state: nonce(), returnTo: location.href }, { ticket: signIn.ticket })
        return true
      } catch { return false }
    },

    signedOut() {
      if (allowed) {
        try { localStorage.setItem(signOutKey, '1') } catch { /* Browser storage is optional. */ }
      }
    },
  }
}
