import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, ChevronDown, Download, Eye, LoaderCircle, Palette, Save, Sparkles, Upload, Smartphone, Square } from 'lucide-react'
import type { Team } from '../types'
import type { Player } from '../types'
import Poster from './Poster'
import { createFields, kindLabels, ratioLabels, templateDefinitions, type DesignFields, type DesignKind, type SavedDesign, type TemplateStyle } from './model'
import { readDesigns, writeDesigns } from './storage'
import { downloadPoster } from './export'
import type { LeagueMatch } from '../matches/model'
import { isPlayed, isTeamMatch, matchValue, resolveAfadeTeamId, type ApiStanding } from '../matches/model'

interface Props { team: Team; players: Player[]; standings: ApiStanding[]; matches: LeagueMatch[]; initialMatchId: string | null; initialDesignId: string | null; onBack: () => void; onNotice: (message: string) => void }
const kinds: { id: DesignKind; description: string }[] = [
  { id: 'matchday', description: 'Anuncia el próximo partido' }, { id: 'callup', description: 'Presenta a los convocados' },
  { id: 'lineup', description: 'Muestra tu quinteto en pista' }, { id: 'result', description: 'Comparte el marcador final' }, { id: 'mvp', description: 'Destaca al jugador del partido' }, { id: 'standings', description: 'Publica la tabla de la liga' },
]

export default function DesignStudio({ team, players, standings, matches, initialMatchId, initialDesignId, onBack, onNotice }: Props) {
  const [kind, setKind] = useState<DesignKind>('matchday')
  const [template, setTemplate] = useState<TemplateStyle>('elite')
  const [templateFilter, setTemplateFilter] = useState<'all' | 'pro' | 'clean' | 'modern' | 'creative'>('all')
  const [fields, setFields] = useState<DesignFields>(() => createFields(team))
  const [name, setName] = useState('')
  const [designId, setDesignId] = useState<string | null>(null)
  const [review, setReview] = useState(false)
  const [busy, setBusy] = useState(false)
  const posterRef = useRef<HTMLElement>(null)
  const playerNames = useMemo(() => fields.players.split('\n').map((player) => player.trim()).filter(Boolean), [fields.players])
  const selectedCallups = fields.callupPlayers || []
  const selectedLineup = fields.lineupPlayers || []
  const teamAfadeId = resolveAfadeTeamId(team, standings)
  const designMatches = useMemo(() => matches.filter((match) => isTeamMatch(match, teamAfadeId, team)), [matches, teamAfadeId, team])
  const resultMatches = designMatches.filter(isPlayed)
  const callupChoices = useMemo(() => {
    const active = players.filter((player) => player.active)
    const removed = selectedCallups.filter((snapshot) => !active.some((player) => player.id === snapshot.id))
    return [...removed.map((player) => ({ ...player, shortName: player.displayName, active: false })), ...active]
  }, [players, selectedCallups])
  const lineupChoices = useMemo(() => {
    const active = players.filter((player) => player.active)
    const removed = selectedLineup.filter((snapshot) => !active.some((player) => player.id === snapshot.id))
    return [...removed.map((player) => ({ ...player, shortName: player.displayName, active: false })), ...active]
  }, [players, selectedLineup])
  const mvpPlayers = players.filter((player) => player.teamId === team.id)
  const activeMvpPlayers = mvpPlayers.filter((player) => player.active)
  const filteredTemplates = useMemo(() => {
    if (templateFilter === 'all') return templateDefinitions
    return templateDefinitions.filter((item) => item.group === templateFilter)
  }, [templateFilter])

  useEffect(() => {
    if (!initialDesignId) {
      const fixture = initialMatchId ? matches.find((match) => match.id === initialMatchId) : undefined
      setFields(createFields(team)); setKind(fixture ? (isPlayed(fixture) ? 'result' : 'matchday') : 'matchday'); setTemplate('elite'); setName(''); setDesignId(null); setReview(false)
      if (initialMatchId) { const fixture = matches.find((match) => match.id === initialMatchId); if (fixture) setFields((base) => applyFixture(base, fixture, team, teamAfadeId)) }
      return
    }
    const saved = readDesigns().find((item) => item.id === initialDesignId)
    if (saved) {
      setFields({ ...createFields(saved.teamSnapshot), ...saved.fields, aspectRatio: saved.fields.aspectRatio || saved.aspectRatio || 'stories', playerPositions: saved.fields.playerPositions || {} })
      setKind(saved.kind)
      setTemplate(saved.template)
      setName(saved.name)
      setDesignId(saved.id)
      setReview(false)
    }
  }, [initialDesignId, initialMatchId, team.id])

  useEffect(() => { if (kind === 'standings' && standings.length && fields.standingsSnapshot !== standings) update('standingsSnapshot', standings) }, [kind, standings])

  useEffect(() => {
    if (!fields.mvpPlayerId) return
    const belongsToTeam = players.some((player) => player.id === fields.mvpPlayerId && player.teamId === team.id)
    if (!belongsToTeam) setFields((current) => current.mvpPlayerId === fields.mvpPlayerId ? { ...current, mvpPlayerId: '' } : current)
  }, [fields.mvpPlayerId, players, team.id])

  function selectMatch(id: string) { const fixture = matches.find((match) => match.id === id); if (fixture) setFields((current) => applyFixture(current, fixture, team, teamAfadeId)); else update('matchId', '') }

  function update<K extends keyof DesignFields>(key: K, value: DesignFields[K]) {
    setFields((current) => ({ ...current, [key]: value }))
  }

  function setTeamLocation(location: 'home' | 'away') {
    if (location === fields.teamLocation) return
    setFields((current) => ({
      ...current,
      teamLocation: location,
      ...(kind === 'result' ? {
        homeTeam: current.awayTeam || current.opponent,
        awayTeam: current.homeTeam,
        homeGoals: current.awayGoals,
        awayGoals: current.homeGoals,
      } : {}),
    }))
  }

  function toggleCallup(player: { id: string; name: string; displayName?: string; shortName?: string; number: number; position: string; photo?: string; regularCaptain?: boolean; active?: boolean }) {
    const exists = selectedCallups.some((item) => item.id === player.id)
    const next = exists ? selectedCallups.filter((item) => item.id !== player.id) : [...selectedCallups, { id: player.id, name: player.name, displayName: player.displayName || player.shortName || player.name, number: player.number, position: player.position, photo: player.photo || '', regularCaptain: Boolean(player.regularCaptain) }]
    setFields((current) => ({ ...current, callupPlayers: next, ...(player.id === current.goalkeeper && exists ? { goalkeeper: '' } : {}), ...(player.id === current.secondGoalkeeper && exists ? { secondGoalkeeper: '' } : {}), ...(player.id === current.captain && exists ? { captain: '' } : {}) }))
  }

  function toggleLineup(player: { id: string; name: string; displayName?: string; shortName?: string; number: number; position: string; photo?: string; regularCaptain?: boolean; active?: boolean }) {
    const exists = selectedLineup.some((item) => item.id === player.id)
    const next = exists ? selectedLineup.filter((item) => item.id !== player.id) : [...selectedLineup, { id: player.id, name: player.name, displayName: player.displayName || player.shortName || player.name, number: player.number, position: player.position, photo: player.photo || '', regularCaptain: Boolean(player.regularCaptain) }]
    setFields((current) => ({ ...current, lineupPlayers: next, ...(player.id === current.goalkeeper && exists ? { goalkeeper: '' } : {}) }))
  }

  function selectMvpPlayer(id: string) {
    const player = activeMvpPlayers.find((item) => item.id === id)
    if (!player) {
      update('mvpPlayerId', '')
      return
    }
    setFields((current) => ({
      ...current,
      mvpPlayerId: player.id,
      playerName: player.shortName || player.name,
      playerNumber: String(player.number),
      playerPhoto: player.photo || ''
    }))
  }

  function uploadImage(key: 'playerPhoto' | 'opponentCrest' | 'sponsorLogo', file?: File) {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { onNotice('Usa una imagen PNG, JPEG o WebP.'); return }
    if (file.size > 2 * 1024 * 1024) { onNotice('La imagen debe pesar menos de 2 MB.'); return }
    const reader = new FileReader()
    reader.onerror = () => onNotice('No se pudo leer la imagen. Prueba con otro archivo.')
    reader.onload = () => {
      const image = String(reader.result)
      if (key === 'opponentCrest') setFields((current) => ({ ...current, opponentCrest: image, opponentAfadeTeamId: null }))
      else update(key, image)
    }
    reader.readAsDataURL(file)
  }

  function validate(): string | null {
    if (kind === 'matchday' && !fields.opponent.trim()) return 'Añade el nombre del rival para el Matchday.'
    if (kind === 'standings' && !(fields.standingsSnapshot || []).length) return 'No hay clasificación sincronizada. Actualiza AFADE en Partidos e inténtalo de nuevo.'
    if (kind === 'callup' && selectedCallups.length > 16) return 'El cartel admite hasta 16 convocados. Reduce la lista para que todos aparezcan.'
    if (kind === 'callup' && selectedCallups.length === 0) return 'Selecciona al menos un jugador de la plantilla para la convocatoria.'
    if (kind === 'lineup' && selectedLineup.length > 10) return 'La pista admite hasta 10 jugadores. Reduce la lista para que todos aparezcan.'
    if (kind === 'lineup' && selectedLineup.length === 0 && playerNames.length === 0) return 'Selecciona al menos un jugador de la plantilla para la alineación.'
    if (kind === 'result') {
      if (!fields.homeTeam.trim() || !fields.awayTeam.trim() || fields.homeGoals === '' || fields.awayGoals === '') return 'Completa los dos equipos y el marcador.'
      if (![fields.homeGoals, fields.awayGoals].every((value) => /^\d{1,2}$/.test(value))) return 'El marcador debe contener goles enteros entre 0 y 99.'
    }
    if (kind === 'mvp' && !fields.playerName.trim()) return 'Escribe el nombre del jugador destacado.'
    return null
  }

  function saveDesign() {
    const problem = validate()
    if (problem) { onNotice(problem); return }
    const savedName = name.trim() || `${kindLabels[kind]}${fields.opponent ? ` vs ${fields.opponent}` : ''}`
    const now = new Date().toISOString()
    const existing = readDesigns()
    const previous = existing.find((design) => design.id === designId)
    const item: SavedDesign = {
      id: designId || crypto.randomUUID(),
      teamId: team.id,
      name: savedName,
      kind,
      template,
      aspectRatio: fields.aspectRatio || 'stories',
      fields,
      teamSnapshot: team,
      createdAt: previous?.createdAt || now,
      updatedAt: now
    }
    try {
      writeDesigns([item, ...existing.filter((design) => design.id !== item.id)])
      setDesignId(item.id); setName(savedName); onNotice('Diseño guardado en este dispositivo.')
    } catch { onNotice('No se pudo guardar el diseño. Revisa el espacio disponible del navegador.') }
  }

  async function download() {
    if (!posterRef.current) return
    const problem = validate()
    if (problem) { onNotice(problem); return }
    setBusy(true)
    try {
      const currentRatio = fields.aspectRatio || 'stories'
      const { width, height } = await downloadPoster(posterRef.current, name || `${kindLabels[kind]}_${team.shortName || team.name}`, currentRatio)
      onNotice(`PNG descargado con éxito (${width} × ${height} px).`)
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'No se pudo exportar el PNG. Vuelve a intentarlo.')
    } finally {
      setBusy(false)
    }
  }

  function changeKind(next: DesignKind) { setKind(next); setReview(false); if (next === 'standings' && !fields.standingsSnapshot?.length) update('standingsSnapshot', standings); if (!name) setName('') }
  function saveAndReview() { const problem = validate(); if (problem) { onNotice(problem); return } setReview(true) }

  return <div className={`page-content studio-page ${review ? 'studio-review-mode' : ''}`}>
    <div className="studio-heading"><div><div className="eyebrow"><span className="live-dot"/> ESTUDIO CREATIVO</div><h1>{review ? 'Revisa tu diseño' : 'Crear diseño'}<span>.</span></h1><p>{review ? 'Comprueba el cartel completo antes de guardarlo o descargarlo.' : 'Elige un formato, completa los datos y mira cómo toma forma al instante.'}</p></div><button className="button-quiet studio-back" onClick={onBack}><ArrowLeft size={15}/> Volver</button></div>
    {review ? <div className="review-layout"><div className="review-poster"><Poster ref={posterRef} kind={kind} template={template} fields={fields} team={team} standings={standings}/></div><aside className="review-panel panel"><span className="eyebrow small-eyebrow">REVISIÓN FINAL</span><h2>{name.trim() || `${kindLabels[kind]}${fields.opponent ? ` vs ${fields.opponent}` : ''}`}</h2><p>{ratioLabels[fields.aspectRatio || 'stories'].name} · {ratioLabels[fields.aspectRatio || 'stories'].dims}</p><div className="review-ratio-switch"><button type="button" className={fields.aspectRatio !== 'square' ? 'active' : ''} onClick={() => update('aspectRatio', 'stories')}><Smartphone size={14}/> Stories (9:16)</button><button type="button" className={fields.aspectRatio === 'square' ? 'active' : ''} onClick={() => update('aspectRatio', 'square')}><Square size={14}/> Cuadrado (1:1)</button></div><label className="field review-name"><span className="field-label">NOMBRE DEL DISEÑO</span><input value={name} maxLength={60} onChange={(event) => setName(event.target.value)} placeholder={`${kindLabels[kind]} · ${team.shortName || team.name || 'Mi equipo'}`}/></label><button className="review-action" onClick={() => setReview(false)}><ArrowLeft size={16}/> Volver a editar</button><button className="review-action" onClick={() => setReview(false)}><Palette size={16}/> Cambiar plantilla</button><button className="button-primary review-save" onClick={saveDesign}><Save size={16}/> Guardar diseño</button><button className="button-primary review-download" disabled={busy} onClick={download}>{busy ? <LoaderCircle size={16} className="spin"/> : <Download size={16}/>} {busy ? 'Preparando PNG…' : `Descargar PNG (${fields.aspectRatio === 'square' ? '1080×1080' : '1080×1920'})`}</button><button className="review-cancel" onClick={() => setReview(false)}>Cancelar</button></aside></div> : <div className="studio-layout"><section className="studio-controls">
      <div className="studio-step"><span className="step-number">01</span><div className="step-copy"><strong>¿Qué vamos a contar?</strong><span>Elige el tipo de publicación</span></div></div>
      <div className="kind-grid">{kinds.map(({ id, description }) => <button key={id} className={`kind-option ${kind === id ? 'selected' : ''}`} onClick={() => changeKind(id)}><span>{kindLabels[id]}</span><small>{description}</small>{kind === id && <Check size={15}/>}</button>)}</div>

      <div className="studio-step"><span className="step-number">02</span><div className="step-copy"><strong>Formato de publicación</strong><span>Adapta el cartel a tu canal de redes sociales</span></div></div>
      <div className="ratio-grid">
        <button type="button" className={`ratio-option ${fields.aspectRatio !== 'square' ? 'selected' : ''}`} onClick={() => update('aspectRatio', 'stories')}>
          <Smartphone size={18}/>
          <div>
            <strong>Stories / Reels (9:16)</strong>
            <small>1080 × 1920 px · Pantalla completa vertical</small>
          </div>
          {fields.aspectRatio !== 'square' && <Check size={14}/>}
        </button>
        <button type="button" className={`ratio-option ${fields.aspectRatio === 'square' ? 'selected' : ''}`} onClick={() => update('aspectRatio', 'square')}>
          <Square size={18}/>
          <div>
            <strong>Feed Cuadrado (1:1)</strong>
            <small>1080 × 1080 px · Muro de Instagram, Twitter y Web</small>
          </div>
          {fields.aspectRatio === 'square' && <Check size={14}/>}
        </button>
      </div>

      <div className="studio-step"><span className="step-number">03</span><div className="step-copy"><strong>Completa los detalles</strong><span>Solo aparecerán los campos de este formato</span></div></div>
      <div className="design-fields panel">{kind === 'matchday' && <><MatchPicker label="PARTIDO IMPORTADO O MANUAL (OPCIONAL)" value={fields.matchId} matches={designMatches} onChange={selectMatch}/><TextField label="RIVAL *" value={fields.opponent} placeholder="Ej. Atlético Central" onChange={(value) => {
        setFields((current) => current.matchId && value.trim() !== current.opponent.trim()
          ? { ...current, matchId: '', opponent: value, opponentAfadeTeamId: null, opponentCrest: '', date: '', time: '', venue: '', round: '', competition: '' }
          : { ...current, opponent: value })
      }} required/><ImageField label="ESCUDO DEL RIVAL" value={fields.opponentCrest} onSelect={(file) => uploadImage('opponentCrest', file)} onRemove={() => update('opponentCrest', '')}/><LocationField value={fields.teamLocation} onChange={setTeamLocation}/><TwoFields><TextField label="FECHA" value={fields.date} type="date" onChange={(v) => update('date', v)}/><TextField label="HORA" value={fields.time} type="time" onChange={(v) => update('time', v)}/></TwoFields><TextField label="PABELLÓN / CAMPO" value={fields.venue} placeholder="Nombre del pabellón o pista" onChange={(v) => update('venue', v)}/><TwoFields><TextField label="COMPETICIÓN" value={fields.competition} placeholder="Liga o torneo" onChange={(v) => update('competition', v)}/><TextField label="JORNADA" value={fields.round} placeholder="Jornada 08" onChange={(v) => update('round', v)}/></TwoFields><TextField label="TITULAR PERSONALIZADO" value={fields.headline} placeholder="Por defecto: MATCHDAY" onChange={(v) => update('headline', v)}/><TextField label="MENSAJE" value={fields.message} placeholder="¡Os esperamos en la grada!" onChange={(v) => update('message', v)}/></>}
        {kind === 'callup' && <><TextField label="RIVAL" value={fields.opponent} placeholder="Ej. Atlético Central" onChange={(v) => update('opponent', v)}/><div className="field callup-picker"><span className="field-label">JUGADORES CONVOCADOS · {selectedCallups.length} SELECCIONADOS</span>{callupChoices.length ? <div className="callup-pick-grid">{callupChoices.map((player) => {const selected=selectedCallups.some((item)=>item.id===player.id);return <label key={player.id} className={`callup-pick ${selected?'picked':''} ${player.active?'':'archived'}`}><input type="checkbox" checked={selected} onChange={() => toggleCallup(player)}/><span className="pick-check">{selected&&<Check size={12}/>}</span><span className="pick-photo">{player.photo?<img src={player.photo} alt=""/>:<b>{player.number}</b>}</span><span className="pick-info"><strong>{player.shortName||player.name}</strong><small>{player.position}{player.regularCaptain?' · Capitán habitual':''}{player.active?'':' · Inactivo (histórico)'}</small></span></label>})}</div>:<div className="callup-empty">La plantilla está vacía. Añade jugadores en la pestaña <b>Plantilla</b> y vuelve aquí para convocarlos.</div>}</div><label className="toggle-field"><input type="checkbox" checked={fields.showCallupPhotos} onChange={(event) => update("showCallupPhotos", event.target.checked)}/><span>Mostrar fotos de los jugadores</span></label><TwoFields><CallupRoleSelect label="PORTERO 1" value={fields.goalkeeper} options={selectedCallups.filter((player) => player.id !== fields.secondGoalkeeper)} onChange={(v) => update('goalkeeper', v)}/><CallupRoleSelect label="PORTERO 2 (OPCIONAL)" value={fields.secondGoalkeeper} options={selectedCallups.filter((player) => player.id !== fields.goalkeeper)} onChange={(v) => update('secondGoalkeeper', v)}/></TwoFields><CallupRoleSelect label="CAPITÁN DE ESTE PARTIDO" value={fields.captain} options={selectedCallups} onChange={(v) => update('captain', v)}/><TwoFields><TextField label="FECHA" value={fields.date} type="date" onChange={(v) => update('date', v)}/><TextField label="HORA" value={fields.time} type="time" onChange={(v) => update('time', v)}/></TwoFields><TextField label="MENSAJE" value={fields.message} placeholder="¡A por los 3 puntos!" onChange={(v) => update('message', v)}/></>}
        {kind === 'lineup' && <><TextField label="RIVAL" value={fields.opponent} placeholder="Opcional" onChange={(v) => update('opponent', v)}/><div className="field callup-picker"><span className="field-label">JUGADORES EN PISTA · {selectedLineup.length} SELECCIONADOS</span>{lineupChoices.length ? <div className="callup-pick-grid">{lineupChoices.map((player) => {const selected=selectedLineup.some((item)=>item.id===player.id);return <label key={player.id} className={`callup-pick ${selected?'picked':''} ${player.active?'':'archived'}`}><input type="checkbox" checked={selected} onChange={() => toggleLineup(player)}/><span className="pick-check">{selected&&<Check size={12}/>}</span><span className="pick-photo">{player.photo?<img src={player.photo} alt=""/>:<b>{player.number}</b>}</span><span className="pick-info"><strong>{player.shortName||player.name}</strong><small>{player.position}{player.active?'':' · Inactivo (histórico)'}</small></span></label>})}</div>:<div className="callup-empty">Añade primero jugadores en la pestaña <b>Plantilla</b>.</div>}</div><label className="toggle-field"><input type="checkbox" checked={fields.showLineupPhotos} onChange={(event) => update('showLineupPhotos', event.target.checked)}/><span>Mostrar fotografías en la alineación</span></label><CallupRoleSelect label="PORTERO" value={fields.goalkeeper} options={selectedLineup} onChange={(v) => update('goalkeeper', v)}/><TextField label="MENSAJE" value={fields.message} placeholder="Quinteto inicial" onChange={(v) => update('message', v)}/></>}
        {kind === 'standings' && <><p className="standings-editor-note">Clasificación guardada para este cartel. El equipo del club se resaltará automáticamente.</p><label className="field design-input"><span className="field-label">EQUIPOS A MOSTRAR</span><span className="select-wrap"><select value={fields.standingsCount} onChange={(event) => update('standingsCount', Number(event.target.value))}><option value={0}>Clasificación completa ({fields.standingsSnapshot?.length || standings.length})</option>{Array.from({ length: Math.max(0, (fields.standingsSnapshot?.length || standings.length) - 3) }, (_, index) => index + 4).map((count) => <option value={count} key={count}>Primeros {count} equipos</option>)}</select><ChevronDown size={14}/></span></label><TextField label="TITULAR" value={fields.headline} placeholder="Clasificación oficial" onChange={(v) => update('headline', v)}/><label className="toggle-field"><input type="checkbox" checked={fields.showCrest} onChange={(event) => update('showCrest', event.target.checked)}/><span>Mostrar escudos</span></label></>}
        {kind === 'result' && <><MatchPicker label="RESULTADO IMPORTADO O MANUAL (OPCIONAL)" value={fields.matchId} matches={resultMatches} onChange={selectMatch}/><LocationField value={fields.teamLocation} onChange={setTeamLocation}/><TwoFields><TextField label="EQUIPO LOCAL *" value={fields.homeTeam} placeholder="Local" onChange={(v) => update('homeTeam', v)} required/><TextField label="EQUIPO VISITANTE *" value={fields.awayTeam} placeholder="Visitante" onChange={(v) => update('awayTeam', v)} required/></TwoFields><ImageField label={fields.teamLocation === 'home' ? 'ESCUDO VISITANTE' : 'ESCUDO LOCAL'} value={fields.opponentCrest} onSelect={(file) => uploadImage('opponentCrest', file)} onRemove={() => update('opponentCrest', '')}/><TwoFields><TextField label="GOLES LOCAL *" value={fields.homeGoals} type="number" min="0" max="99" onChange={(v) => update('homeGoals', v)} required/><TextField label="GOLES VISITANTE *" value={fields.awayGoals} type="number" min="0" max="99" onChange={(v) => update('awayGoals', v)} required/></TwoFields><TextArea label="GOLEADORES (OPCIONAL)" value={fields.scorers} placeholder={'Nombre: goles\nEj. Alex: 2'} onChange={(v) => update('scorers', v)} hint="Añade los autores de los goles si deseas que figuren en el cartel."/><TwoFields><TextField label="FECHA" value={fields.date} type="date" onChange={(v) => update('date', v)}/><TextField label="COMPETICIÓN" value={fields.competition} placeholder="Opcional" onChange={(v) => update('competition', v)}/></TwoFields><TextField label="TITULAR O MENSAJE" value={fields.headline} placeholder="Por defecto: FINAL" onChange={(v) => update('headline', v)}/></>}
        {kind === 'mvp' && <><label className="field design-input"><span className="field-label">JUGADOR DE LA PLANTILLA</span><span className="select-wrap"><select value={mvpPlayers.some((player) => player.id === fields.mvpPlayerId) ? fields.mvpPlayerId : ''} onChange={(event) => selectMvpPlayer(event.target.value)}><option value="">Elegir jugador o escribir manualmente</option>{mvpPlayers.map((player) => <option key={player.id} value={player.id} disabled={!player.active}>{player.shortName || player.name} · #{player.number}{player.active ? '' : ' (inactivo)'}</option>)}</select><ChevronDown size={14}/></span><small className="field-hint">{activeMvpPlayers.length ? 'Al elegirlo se completarán nombre, dorsal y foto. Puedes editarlos después.' : 'No hay jugadores activos en este equipo. Añádelos en Plantilla o completa los campos manualmente.'}</small></label><TextField label="JUGADOR *" value={fields.playerName} placeholder="Nombre del jugador" onChange={(v) => update('playerName', v)} required/><ImageField label="FOTOGRAFÍA DEL JUGADOR" value={fields.playerPhoto} onSelect={(file) => uploadImage('playerPhoto', file)} onRemove={() => update('playerPhoto', '')}/><TextField label="DORSAL" value={fields.playerNumber} placeholder="Ej. 10" onChange={(v) => update('playerNumber', v)}/><TextField label="RIVAL" value={fields.opponent} placeholder="Opcional" onChange={(v) => update('opponent', v)}/><TextField label="TITULAR" value={fields.headline} placeholder="MVP / Jugador del partido" onChange={(v) => update('headline', v)}/><TextArea label="ESTADÍSTICAS" value={fields.stats} placeholder="2 goles · 1 asistencia" onChange={(v) => update('stats', v)}/></>}
      </div>

      <div className="studio-step"><span className="step-number">04</span><div className="step-copy"><strong>Elige una plantilla visual</strong><span>10 direcciones artísticas profesionales · Cambio instantáneo sin pérdida de datos</span></div></div>
      <div className="style-gallery-filters">
        <button type="button" className={templateFilter === 'all' ? 'active' : ''} onClick={() => setTemplateFilter('all')}>
          Todos los estilos ({templateDefinitions.length})
        </button>
        <button type="button" className={templateFilter === 'pro' ? 'active' : ''} onClick={() => setTemplateFilter('pro')}>
          Pro & Estadio
        </button>
        <button type="button" className={templateFilter === 'clean' ? 'active' : ''} onClick={() => setTemplateFilter('clean')}>
          Minimal & Editorial
        </button>
        <button type="button" className={templateFilter === 'modern' ? 'active' : ''} onClick={() => setTemplateFilter('modern')}>
          Cyber & Futuro
        </button>
        <button type="button" className={templateFilter === 'creative' ? 'active' : ''} onClick={() => setTemplateFilter('creative')}>
          Urbano & Retro
        </button>
      </div>

      <div className="template-grid style-gallery-grid">
        {filteredTemplates.map((item) => {
          const isSelected = template === item.id
          return (
            <button
              key={item.id}
              type="button"
              className={`template-option style-gallery-card ${isSelected ? 'selected' : ''}`}
              onClick={() => setTemplate(item.id)}
            >
              <span className={`template-swatch swatch-${item.id}`}>
                <i/><b/><em/>
                <span className="swatch-badge">{item.badge}</span>
              </span>
              <div className="style-card-header">
                <strong>{item.name}</strong>
                {isSelected && <span className="style-card-active-pill"><Check size={11}/> Activo</span>}
              </div>
              <span className="style-card-tagline">{item.tagline}</span>
              <small>{item.description}</small>
            </button>
          )
        })}
      </div>

      <div className="studio-step"><span className="step-number">05</span><div className="step-copy"><strong>Personaliza identidad y patrocinadores</strong><span>Se aplican al cartel en tiempo real</span></div></div>
      <div className="color-fields design-colors">{([['primaryColor','Principal'],['secondaryColor','Secundario'],['accentColor','Acento']] as const).map(([key, label]) => <label className="color-field" key={key}><input type="color" value={fields[key]} onChange={(event) => update(key, event.target.value)}/><span>{label}<small>{fields[key].toUpperCase()}</small></span></label>)}</div>

      <div className="custom-branding-fields panel">
        <TwoFields>
          <TextField label="ETIQUETA DE CABECERA" value={fields.badgeText} placeholder="Ej. FÚTBOL SALA / CLUB" onChange={(v) => update('badgeText', v)}/>
          <TextField label="CATEGORÍA / TEMPORADA" value={fields.categoryText} placeholder="Ej. SENIOR A / 26-27" onChange={(v) => update('categoryText', v)}/>
        </TwoFields>
        <label className="toggle-field"><input type="checkbox" checked={fields.showCrest} onChange={(event) => update('showCrest', event.target.checked)}/><span>Mostrar escudo del club</span></label>
        <label className="toggle-field"><input type="checkbox" checked={fields.showDate} onChange={(event) => update('showDate', event.target.checked)}/><span>Mostrar fecha y hora</span></label>

        <label className="toggle-field"><input type="checkbox" checked={fields.showSponsor} onChange={(event) => update('showSponsor', event.target.checked)}/><span>Incluir patrocinador oficial en el cartel</span></label>
        {fields.showSponsor && (
          <div className="sponsor-edit-fields">
            <TextField label="NOMBRE DEL PATROCINADOR" value={fields.sponsorName} placeholder="Ej. Deportes García" onChange={(v) => update('sponsorName', v)}/>
            <ImageField label="LOGO DEL PATROCINADOR" value={fields.sponsorLogo} onSelect={(file) => uploadImage('sponsorLogo', file)} onRemove={() => update('sponsorLogo', '')}/>
          </div>
        )}
      </div>

      <label className="field design-name"><span className="field-label">NOMBRE DEL DISEÑO (OPCIONAL)</span><input value={name} maxLength={60} onChange={(event) => setName(event.target.value)} placeholder={`${kindLabels[kind]} · ${team.shortName || team.name || 'Mi equipo'}`}/></label>
      <div className="studio-controls-actions"><button className="button-primary" onClick={saveAndReview}><Eye size={16}/> Vista previa y revisar</button></div>
    </section>
    <aside className="studio-preview"><div className="preview-topline"><span><span className="live-dot"/> VISTA PREVIA EN VIVO</span><small>{ratioLabels[fields.aspectRatio || 'stories'].name}</small></div><div className="preview-stage"><Poster ref={posterRef} kind={kind} template={template} fields={fields} team={team} standings={standings} onPlayerPosition={(index, x, y) => update('playerPositions', { ...fields.playerPositions, [String(index)]: { x, y } })}/></div><div className="preview-caption"><Sparkles size={14}/> {kind === 'lineup' ? 'Arrastra cada marcador para cambiar su posición en pista.' : 'Los datos se conservan al cambiar de plantilla y formato.'}</div></aside>
    </div>}
  </div>
}

function TextField({ label, value, onChange, placeholder, type = 'text', required = false, min, max }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; type?: string; required?: boolean; min?: string; max?: string }) {
  return <label className="field design-input"><span className="field-label">{label}</span><input type={type} value={value} min={min} max={max} required={required} onChange={(event) => onChange(event.target.value)} placeholder={placeholder}/></label>
}
function TextArea({ label, value, onChange, placeholder, hint }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; hint?: string }) {
  return <label className="field design-input"><span className="field-label">{label}</span><textarea value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} rows={4}/>{hint && <small className="field-hint">{hint}</small>}</label>
}
function CallupRoleSelect({ label, value, options, onChange }: { label: string; value: string; options: DesignFields['callupPlayers']; onChange: (value: string) => void }) {
  return <label className="field design-input"><span className="field-label">{label}</span><span className="select-wrap"><select value={value} onChange={(event) => onChange(event.target.value)}><option value="">Sin asignar</option>{options.map((player) => <option key={player.id} value={player.id}>{player.displayName || player.name} · #{player.number}</option>)}</select><ChevronDown size={14}/></span></label>
}
function LocationField({ value, onChange }: { value: 'home' | 'away'; onChange: (value: 'home' | 'away') => void }) {
  return <div className="field design-input"><span className="field-label">MI EQUIPO JUEGA COMO</span><div className="side-switch"><button type="button" className={value === 'home' ? 'selected' : ''} onClick={() => onChange('home')}>Local</button><button type="button" className={value === 'away' ? 'selected' : ''} onClick={() => onChange('away')}>Visitante</button></div></div>
}
function ImageField({ label, value, onSelect, onRemove }: { label: string; value: string; onSelect: (file?: File) => void; onRemove: () => void }) {
  return <div className="field design-input"><span className="field-label">{label}</span><div className={`image-field-row ${value ? 'has-image' : ''}`}><label className="image-file-button"><Upload size={14}/><span>{value ? 'Cambiar imagen' : 'Subir imagen'}</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { onSelect(event.target.files?.[0]); event.currentTarget.value = '' }}/></label><small>{value ? 'Imagen cargada' : 'PNG, JPEG o WebP · máx. 2 MB'}</small>{value && <button type="button" className="image-remove" onClick={onRemove}>Quitar</button>}</div>{value && <img className="image-field-preview" src={value} alt={`Vista previa: ${label.toLowerCase()}`}/>}</div>
}
function TwoFields({ children }: { children: React.ReactNode }) { return <div className="two-fields">{children}</div> }
function MatchPicker({ label, value, matches, onChange }: { label: string; value: string; matches: LeagueMatch[]; onChange: (id: string) => void }) {
  return <label className="field design-input"><span className="field-label">{label}</span><span className="select-wrap"><select value={value} onChange={(event) => onChange(event.target.value)}><option value="">Rellenar manualmente</option>{matches.map((match) => { const home = matchValue(match, 'homeName') || 'Equipo pendiente'; const away = matchValue(match, 'awayName') || 'Equipo pendiente'; const date = matchValue(match, 'date'); return <option key={match.id} value={match.id}>J{matchValue(match, 'round')} · {home} vs {away}{date ? ` · ${date}` : ' · Fecha pendiente'}</option> })}</select><ChevronDown size={14}/></span>{matches.length === 0 && <small className="field-hint">Sin partidos importados disponibles. Entra en Partidos para actualizar el calendario.</small>}</label>
}
function applyFixture(fields: DesignFields, match: LeagueMatch, team: Team, teamAfadeId?: number): DesignFields {
  const homeName = matchValue(match, 'homeName'); const awayName = matchValue(match, 'awayName')
  const homeCrest = matchValue(match, 'homeCrest'); const awayCrest = matchValue(match, 'awayCrest')
  const homeSide = match.home.teamId === teamAfadeId
  const awaySide = match.away.teamId === teamAfadeId
  const location = homeSide ? 'home' : awaySide ? 'away' : fields.teamLocation
  const opponent = homeSide ? awayName : awaySide ? homeName : awayName
  const opponentCrest = homeSide ? awayCrest : awaySide ? homeCrest : awayCrest
  const opponentAfadeTeamId = homeSide ? match.away.teamId : awaySide ? match.home.teamId : null
  return { ...fields, matchId: match.id, opponentAfadeTeamId, teamLocation: location, opponent, opponentCrest, date: matchValue(match, 'date'), time: matchValue(match, 'time'), venue: matchValue(match, 'venue'), round: matchValue(match, 'round'), competition: match.group ? `Grupo ${match.group}` : '', homeTeam: homeName || team.shortName || team.name, awayTeam: awayName || '', homeGoals: matchValue(match, 'homeGoals'), awayGoals: matchValue(match, 'awayGoals') }
}
