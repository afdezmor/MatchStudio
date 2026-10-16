import { useEffect, useRef, useState } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { ArrowRight, Check, KeyRound, LoaderCircle, LockKeyhole, Mail, RefreshCw } from 'lucide-react'
import App from '../App'
import { clearLocalWorkspaceData, savePrivateBackup, startWorkspaceSync } from '../lib/cloudWorkspace'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

type AuthMode = 'login' | 'recovery-email' | 'new-password'
type SyncStatus = 'loading' | 'syncing' | 'synced' | 'error'

function SupabaseSetupRequired() {
  return (
    <main className="auth-screen">
      <section className="auth-card">
        <Brand/>
        <span className="auth-kicker">CONFIGURACIÓN NECESARIA</span>
        <h1>Conecta tu espacio privado.</h1>
        <p>MatchStudio necesita las variables públicas de tu proyecto Supabase para iniciar sesión.</p>
        <ol className="setup-steps">
          <li>Crea el archivo <code>.env.local</code> en la raíz del proyecto.</li>
          <li>Copia las variables de <code>.env.example</code> y completa la URL del proyecto y la clave publicable (anon).</li>
          <li>Reinicia el servidor de desarrollo. No introduzcas ni compartas la clave service_role.</li>
        </ol>
      </section>
    </main>
  )
}

function Brand() {
  return <div className="auth-brand"><span className="brand-mark"><span/></span><span>match<strong>studio</strong></span><small>PRO</small></div>
}

function AuthScreen({ initialMessage = '', forcePasswordSetup = false, onPasswordSaved }: { initialMessage?: string; forcePasswordSetup?: boolean; onPasswordSaved?: () => void }) {
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const isPasswordLink = forcePasswordSetup || hashParams.get('type') === 'invite' || hashParams.get('type') === 'recovery'
  const [mode, setMode] = useState<AuthMode>(isPasswordLink ? 'new-password' : 'login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [message, setMessage] = useState(initialMessage)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [session, setSession] = useState<Session | null>(null)

  useEffect(() => {
    let active = true
    if (!supabase) return
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return
      if (sessionError) setError(sessionError.message)
      setSession(data.session)
      setEmail(data.session?.user.email || '')
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      if (nextSession?.user.email) setEmail(nextSession.user.email)
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (mode === 'login') {
        const { error: loginError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (loginError) throw loginError
      } else if (mode === 'recovery-email') {
        const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin
        })
        if (recoveryError) throw recoveryError
        setMessage('Si la cuenta existe, recibirás un enlace para restablecer la contraseña.')
      } else {
        if (password.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.')
        if (password !== confirmation) throw new Error('Las contraseñas no coinciden.')
        const { error: updateError } = await supabase.auth.updateUser({ password })
        if (updateError) throw updateError
        window.history.replaceState(null, '', window.location.pathname + window.location.search)
        setMessage('Contraseña configurada. Tu espacio privado ya está listo.')
        setMode('login')
        setPassword('')
        setConfirmation('')
        onPasswordSaved?.()
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'No se pudo completar la solicitud.')
    } finally {
      setBusy(false)
    }
  }

  const passwordLinkExpired = isPasswordLink && !session
  const title = mode === 'login' ? 'Tu estudio, en privado.' : mode === 'recovery-email' ? 'Recupera el acceso.' : 'Crea tu contraseña.'
  return (
    <main className="auth-screen">
      <section className="auth-card">
        <Brand/>
        <span className="auth-kicker">ESPACIO PRIVADO · MATCHSTUDIO</span>
        <h1>{title}</h1>
        <p>{mode === 'login' ? 'Inicia sesión con la cuenta que el administrador haya invitado.' : mode === 'recovery-email' ? 'Te enviaremos un enlace seguro a la dirección asociada a tu cuenta.' : 'Elige una contraseña para completar tu invitación o recuperación.'}</p>
        {passwordLinkExpired && <div className="auth-alert error">El enlace de invitación o recuperación no es válido o ha caducado. Solicita otro desde Supabase o vuelve a recuperar la contraseña.</div>}
        {!passwordLinkExpired && (
          <form className="auth-form" onSubmit={(event) => void submit(event)}>
            {mode !== 'new-password' && <label><span>Correo electrónico</span><div className="auth-input"><Mail size={17}/><input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nombre@club.es"/></div></label>}
            {mode !== 'recovery-email' && <label><span>{mode === 'login' ? 'Contraseña' : 'Nueva contraseña'}</span><div className="auth-input"><KeyRound size={17}/><input autoComplete={mode === 'login' ? 'current-password' : 'new-password'} type="password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Mínimo 8 caracteres"/></div></label>}
            {mode === 'new-password' && <label><span>Confirma la contraseña</span><div className="auth-input"><LockKeyhole size={17}/><input autoComplete="new-password" type="password" required minLength={8} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="Repite la contraseña"/></div></label>}
            {error && <div className="auth-alert error" role="alert">{error}</div>}
            {message && <div className="auth-alert success" role="status"><Check size={16}/>{message}</div>}
            <button className="auth-submit" disabled={busy || passwordLinkExpired} type="submit">
              {busy ? <LoaderCircle className="spin" size={17}/> : <ArrowRight size={17}/>}
              {busy ? 'Procesando…' : mode === 'login' ? 'Iniciar sesión' : mode === 'recovery-email' ? 'Enviar enlace' : 'Guardar contraseña'}
            </button>
          </form>
        )}
        {mode === 'login' && <button className="auth-link" type="button" onClick={() => { setMode('recovery-email'); setError(''); setMessage('') }}>¿Olvidaste tu contraseña?</button>}
        {mode !== 'login' && (!isPasswordLink || passwordLinkExpired) && <button className="auth-link" type="button" onClick={() => { setMode('login'); setError(''); setMessage('') }}>Volver al inicio de sesión</button>}
        <div className="auth-private-note"><LockKeyhole size={14}/> Acceso solo mediante invitación. El registro público está desactivado.</div>
      </section>
    </main>
  )
}

function CloudWorkspace({ user }: { user: User }) {
  const [attempt, setAttempt] = useState(0)
  const [ready, setReady] = useState(false)
  const [status, setStatus] = useState<SyncStatus>('loading')
  const [statusMessage, setStatusMessage] = useState('')
  const controller = useRef<ReturnType<typeof startWorkspaceSync> | null>(null)

  useEffect(() => {
    let active = true
    setReady(false)
    setStatus('loading')
    const sync = startWorkspaceSync(user, (nextStatus, message) => {
      if (!active) return
      setStatus(nextStatus)
      setStatusMessage(message || '')
    }, () => {
      if (active) window.dispatchEvent(new Event('matchstudio:refresh-app-data'))
    })
    controller.current = sync
    void sync.ready.then(() => {
      if (active) {
        setReady(true)
        setStatus('synced')
      }
    }).catch((error: unknown) => {
      if (active) {
        setStatus('error')
        setStatusMessage(error instanceof Error ? error.message : 'No se pudieron cargar los datos del espacio de trabajo.')
      }
    })
    return () => {
      active = false
      sync.stop()
      if (controller.current === sync) controller.current = null
    }
  }, [user.id, attempt])

  async function signOut() {
    if (!supabase) return
    if (!ready) {
      try {
        savePrivateBackup(user.id)
      } catch (backupError) {
        setStatus('error')
        setStatusMessage(backupError instanceof Error ? backupError.message : 'No se pudo conservar una copia privada local.')
        return
      }
    } else {
      try {
        await controller.current?.syncNow()
      } catch {
        try {
          savePrivateBackup(user.id)
        } catch (backupError) {
          setStatus('error')
          setStatusMessage(backupError instanceof Error ? backupError.message : 'No se pudo conservar una copia privada local.')
          return
        }
      }
    }
    const { error } = await supabase.auth.signOut()
    if (error) {
      setStatus('error')
      setStatusMessage(`No se pudo cerrar la sesión: ${error.message}`)
      return
    }
    clearLocalWorkspaceData()
  }

  if (!ready) {
    return (
      <main className="auth-screen">
        <section className="auth-card">
          <Brand/>
          <span className="auth-kicker">ESPACIO PRIVADO · MATCHSTUDIO</span>
          <h1>{status === 'error' ? 'No se pudo cargar tu espacio.' : 'Preparando tu estudio.'}</h1>
          <p>{status === 'error' ? statusMessage : 'Comprobando tu sesión y sincronizando los datos de forma segura.'}</p>
          {status === 'error' && <button className="auth-submit" onClick={() => setAttempt((value) => value + 1)}><RefreshCw size={16}/> Reintentar</button>}
          <button className="auth-link" onClick={() => void signOut()}>Cerrar sesión</button>
        </section>
      </main>
    )
  }

  const statusLabel = status === 'syncing' ? 'Sincronizando…' : status === 'error' ? statusMessage || 'Error de sincronización' : 'Datos sincronizados'
  return (
    <App
      onSignOut={() => void signOut()}
      cloudStatus={status === 'loading' ? 'synced' : status}
      cloudStatusMessage={statusLabel}
      onCloudRetry={() => void controller.current?.syncNow().catch(() => undefined)}
    />
  )
}

export default function AuthGate() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')
  const [passwordSetup, setPasswordSetup] = useState(() => {
    const type = new URLSearchParams(window.location.hash.replace(/^#/, '')).get('type')
    return type === 'invite' || type === 'recovery'
  })

  useEffect(() => {
    if (!supabase) return
    let active = true
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) setAuthError(error.message)
      setSession(data.session)
      setLoading(false)
    }).catch((error: unknown) => {
      if (!active) return
      setAuthError(error instanceof Error ? error.message : 'No se pudo comprobar la sesión.')
      setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession)
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  if (!isSupabaseConfigured || !supabase) return <SupabaseSetupRequired/>
  if (loading) return <main className="auth-screen"><div className="auth-loading"><LoaderCircle className="spin" size={24}/> Verificando sesión…</div></main>
  if (!session) return <AuthScreen initialMessage={authError}/>
  if (passwordSetup) return <AuthScreen forcePasswordSetup onPasswordSaved={() => setPasswordSetup(false)}/>
  return <CloudWorkspace key={session.user.id} user={session.user}/>
}
