import { forwardRef, useLayoutEffect, useRef, useState } from 'react'
import { Shield } from 'lucide-react'
import type { CSSProperties } from 'react'
import type { DesignFields, DesignKind, TemplateStyle } from './model'
import type { Team } from '../types'
import type { ApiStanding } from '../matches/model'
import CrestImage from '../matches/CrestImage'
import { imageUrl, resolveAfadeTeamId } from '../matches/model'
import './designs.css'

interface Props {
  kind: DesignKind
  template: TemplateStyle
  fields: DesignFields
  team: Team
  standings?: ApiStanding[]
  onPlayerPosition?: (index: number, x: number, y: number) => void
}

const formatDate = (date: string, time: string) => {
  const spanish = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? date.split('-').reverse().join('/')
    : date

  return [spanish, time].filter(Boolean).join(' · ')
}

function LineupAvatar({
  photo,
  number,
  showPhoto
}: {
  photo?: string
  number: number
  showPhoto: boolean
}) {
  const [failedPhoto, setFailedPhoto] = useState('')
  const hasPhoto = showPhoto && Boolean(photo) && failedPhoto !== photo

  return (
    <span className={`pitch-avatar ${hasPhoto ? 'has-photo' : ''}`}>
      {hasPhoto ? (
        <img src={photo} alt="" onError={() => setFailedPhoto(photo || '')} />
      ) : (
        <b aria-hidden="true">{number || '•'}</b>
      )}
    </span>
  )
}

function TeamMatchup({ club, opponent }: { club: string; opponent: string }) {
  return (
    <div className="mvp-matchup">
      <span>{club}</span>
      <b>VS</b>
      <span>{opponent || 'RIVAL'}</span>
    </div>
  )
}

function PosterHeading({
  children,
  template,
  aspectRatio
}: {
  children: string
  template: TemplateStyle
  aspectRatio: string
}) {
  const ref = useRef<HTMLHeadingElement>(null)

  useLayoutEffect(() => {
    const heading = ref.current
    if (!heading) return

    const fit = () => {
      heading.style.fontSize = ''
      heading.style.lineHeight = ''
      if (!heading.clientWidth) return

      const styles = getComputedStyle(heading)
      const baseSize = Number.parseFloat(styles.fontSize)
      if (!Number.isFinite(baseSize) || baseSize <= 0) return

      const fits = (fontSize: number) => {
        heading.style.lineHeight = ''
        heading.style.fontSize = `${fontSize}px`
        const headingStyles = getComputedStyle(heading)
        const lineHeight =
          Number.parseFloat(headingStyles.lineHeight) || fontSize
        const lineCount = new Set(
          [...heading.querySelectorAll<HTMLElement>('.poster-heading-word')].map(
            (word) => word.offsetTop
          )
        ).size
        const fittedLineHeight =
          lineCount > 1 ? Math.max(lineHeight, fontSize * 1.12) : lineHeight
        if (lineCount > 1) {
          heading.style.lineHeight = `${fittedLineHeight}px`
        }

        return (
          heading.scrollWidth <= heading.clientWidth + 1 &&
          heading.scrollHeight <= fittedLineHeight * 3 + 2
        )
      }

      if (fits(baseSize)) return

      let min = Math.min(1, baseSize)
      let max = baseSize
      if (!fits(min)) {
        heading.style.fontSize = `${min}px`
        return
      }

      for (let i = 0; i < 12; i += 1) {
        const candidate = (min + max) / 2
        if (fits(candidate)) min = candidate
        else max = candidate
      }
      fits(min)
    }

    fit()
    const observer = new ResizeObserver(fit)
    if (heading.parentElement) observer.observe(heading.parentElement)
    let cancelled = false
    void document.fonts.ready.then(() => {
      if (!cancelled) fit()
    })

    return () => {
      cancelled = true
      observer.disconnect()
    }
  }, [children, template, aspectRatio])

  return (
    <h1
      ref={ref}
      style={{
        maxHeight: 'none',
        overflowWrap: 'normal',
        wordBreak: 'normal',
        hyphens: 'none',
        textWrap: 'balance',
        whiteSpace: 'normal'
      }}
    >
      {children.split(/(\s+)/).map((part, index) =>
        /^\s+$/.test(part) ? (
          part
        ) : (
          <span
            className="poster-heading-word"
            style={{ display: 'inline-block', whiteSpace: 'nowrap' }}
            key={`${index}-${part}`}
          >
            {part}
          </span>
        )
      )}
    </h1>
  )
}

const Poster = forwardRef<HTMLElement, Props>(function Poster(
  { kind, template, fields, team, standings = [], onPlayerPosition },
  ref
) {
  const contentRef = useRef<HTMLDivElement>(null)
  const squad = fields.players
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 16)

  const callup = fields.callupPlayers || []

  const lineup = fields.lineupPlayers?.length
    ? fields.lineupPlayers
    : squad.map((name, index) => ({
        id: `legacy-${index}`,
        name,
        displayName: name,
        number: 0,
        position: '',
        photo: '',
        regularCaptain: false
      }))

  const [homeGoals, awayGoals] = [
    fields.homeGoals || '—',
    fields.awayGoals || '—'
  ]

  const colors = {
    '--poster-primary': fields.primaryColor,
    '--poster-secondary': fields.secondaryColor,
    '--poster-accent': fields.accentColor
  } as CSSProperties

  const club = team.shortName || team.name || 'TU EQUIPO'

  const title =
    fields.headline.trim() ||
    ({
      matchday: 'MATCHDAY',
      callup: 'CONVOCATORIA',
      lineup: 'ALINEACIÓN',
      result: 'FINAL',
      mvp: 'PLAYER OF THE MATCH',
      standings: 'CLASIFICACIÓN'
    }[kind])

  const currentStandings = fields.standingsSnapshot?.length
    ? fields.standingsSnapshot
    : standings
  const standingRows = currentStandings.slice(
    0,
    fields.standingsCount > 0 ? fields.standingsCount : undefined
  )

  // Resolve the selected team to its stable AFADE ID; the shared resolver only
  // uses an exact normalized name match when no valid saved ID is available.
  const selectedTeamId = resolveAfadeTeamId(team, currentStandings)
  const apiTeamCrest = currentStandings.find(
    (standing) => Number(standing.equipo_id) === selectedTeamId
  )?.equipo_imagen
  const ownTeamCrest = team.crest || imageUrl(apiTeamCrest)
  const teamBadgeSize = fields.aspectRatio === 'square' ? 48 : 84
  const scoreCrestSize = fields.aspectRatio === 'square' ? 48 : 86
  const standingCrestSize = fields.aspectRatio === 'square' ? 14 : 30

  useLayoutEffect(() => {
    const content = contentRef.current
    if (!content) return
    const container = content.parentElement
    if (!container) return

    const fit = () => {
      content.style.setProperty('--poster-content-scale', '1')
      content.style.marginTop = ''
      container.style.justifyContent = ''
      const bounds = container.getBoundingClientRect()
      const containerStyles = getComputedStyle(container)
      const availableHeight =
        container.clientHeight -
        Number.parseFloat(containerStyles.paddingTop) -
        Number.parseFloat(containerStyles.paddingBottom)
      const elements = [...content.querySelectorAll('*')].filter(
        (element) =>
          getComputedStyle(element).display !== 'none' &&
          element.getBoundingClientRect().width > 0 &&
          element.getBoundingClientRect().height > 0
      )
      if (!elements.length || !bounds.height || !bounds.width) return

      const rects = [content.getBoundingClientRect(), ...elements.map((element) => element.getBoundingClientRect())]
      const contentHeight =
        Math.max(...rects.map((rect) => rect.bottom)) -
        Math.min(...rects.map((rect) => rect.top))
      const contentWidth =
        Math.max(...rects.map((rect) => rect.right)) -
        Math.min(...rects.map((rect) => rect.left))
      const scale = Math.min(
        1,
        (availableHeight * 0.96) / contentHeight,
        (container.clientWidth * 0.98) / contentWidth
      )

      content.style.setProperty('--poster-content-scale', String(scale))
      if (scale < 1) {
        container.style.justifyContent = 'flex-start'
        content.style.marginTop = `${Math.max(0, (availableHeight - contentHeight * scale) / 2)}px`
      }
    }

    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(content)

    return () => observer.disconnect()
  }, [kind, template, fields, standingRows])

  return (
    <article
      ref={ref}
      className={`poster-art poster-${template} poster-kind-${kind} poster-ratio-${fields.aspectRatio || 'stories'}`}
      style={colors}
    >
      <div className="poster-ambient-layer" aria-hidden="true">
        <div className="poster-shape poster-shape-one" />
        <div className="poster-shape poster-shape-two" />
        <div className="poster-shape poster-shape-three" />
        <div className="poster-texture-overlay" />
      </div>

      <header className="poster-brand">
        <div className="poster-crest">
          {fields.showCrest ? (
            ownTeamCrest ? (
              <CrestImage
                src={ownTeamCrest}
                teamId={selectedTeamId}
                alt="Escudo del equipo"
                size={29}
              />
            ) : (
              <Shield size={27} />
            )
          ) : null}
        </div>
        <span>{club}</span>
        <i>·</i>
        <small>{fields.badgeText || (team.sport ? String(team.sport).toUpperCase() : 'CLUB')}</small>
        <b>{fields.categoryText || team.category || 'OFICIAL'}</b>

        {template === 'editorial' && <span className="poster-style-tag editorial-tag">EDICIÓN OFICIAL · MATCH MAGAZINE</span>}
        {template === 'futuristic' && <span className="poster-style-tag cyber-tag">[SYS.MATCH:LIVE // HUD-v2]</span>}
        {template === 'street' && <span className="poster-style-tag street-tag">OFFICIAL FIXTURE / URBAN ISSUE</span>}
        {template === 'retro' && <span className="poster-style-tag retro-tag">★ ARCHIVO DEPORTIVO ★</span>}
        {template === 'elite' && <span className="poster-style-tag elite-tag">★ PRO DIVISION ★</span>}
        {template === 'ultras' && <span className="poster-style-tag ultras-tag">DIA DE PARTIDO · ESTADIO</span>}
      </header>

      <main className="poster-content">
        <div className="poster-content-inner" ref={contentRef}>
        <span className="poster-overline">
          {fields.competition || team.season || 'COMPETICIÓN'}
          {fields.round ? ` · ${fields.round}` : ''}
        </span>

        {kind === 'matchday' && (
          <>
            <span className="poster-kicker">
              {fields.teamLocation === 'home'
                ? 'PRÓXIMO PARTIDO · LOCAL'
                : 'PRÓXIMO PARTIDO · VISITANTE'}
            </span>

            <PosterHeading template={template} aspectRatio={fields.aspectRatio || 'stories'}>
              {title}
            </PosterHeading>

            <div className="poster-versus">
              <TeamBadge
                name={
                  fields.teamLocation === 'home'
                    ? club
                    : fields.opponent || 'RIVAL'
                }
                crest={
                  fields.teamLocation === 'home'
                    ? fields.showCrest
                      ? ownTeamCrest
                      : ''
                    : fields.opponentCrest
                }
                teamId={
                  fields.teamLocation === 'home'
                    ? selectedTeamId
                    : fields.opponentAfadeTeamId ?? undefined
                }
                template={template}
                size={teamBadgeSize}
              />

              <b>VS</b>

              <TeamBadge
                name={
                  fields.teamLocation === 'away'
                    ? club
                    : fields.opponent || 'RIVAL'
                }
                crest={
                  fields.teamLocation === 'away'
                    ? fields.showCrest
                      ? ownTeamCrest
                      : ''
                    : fields.opponentCrest
                }
                teamId={
                  fields.teamLocation === 'away'
                    ? selectedTeamId
                    : fields.opponentAfadeTeamId ?? undefined
                }
                template={template}
                size={teamBadgeSize}
              />
            </div>
          </>
        )}

        {kind === 'callup' && (
          <>
            <span className="poster-kicker">CONVOCATORIA</span>
            <PosterHeading template={template} aspectRatio={fields.aspectRatio || 'stories'}>{title}</PosterHeading>

            <div className="poster-match-line callup-match-line">
              <span>{club}</span>
              <b>VS</b>
              <span>{fields.opponent || 'RIVAL'}</span>
            </div>

            <div className={`poster-roster ${callup.length > 10 ? 'dense' : ''}`}>
              {callup.length ? (
                callup.slice(0, 16).map((player) => (
                  <div className="roster-player" key={player.id}>
                    <span className="roster-portrait">
                      {fields.showCallupPhotos && player.photo ? (
                        <img src={player.photo} alt="" />
                      ) : (
                        <b>{player.number}</b>
                      )}
                    </span>

                    <span className="roster-name">
                      <strong>{player.displayName || player.name}</strong>
                      <small>{player.position}</small>
                      {(player.id === fields.goalkeeper || player.id === fields.secondGoalkeeper || player.id === fields.captain) && (
                        <span className="roster-roles">
                          {(player.id === fields.goalkeeper || player.id === fields.secondGoalkeeper) && <i className="role-badge goalkeeper-badge">PORTERO</i>}
                          {player.id === fields.captain && <i className="role-badge captain-badge">CAPITÁN</i>}
                        </span>
                      )}
                    </span>
                  </div>
                ))
              ) : (
                <p className="poster-empty">
                  Selecciona convocados de la plantilla en el editor.
                </p>
              )}
            </div>
          </>
        )}

        {kind === 'lineup' && (
          <>
            <span className="poster-kicker">QUINTETO INICIAL</span>
            <PosterHeading template={template} aspectRatio={fields.aspectRatio || 'stories'}>{title}</PosterHeading>

            <TeamMatchup club={club} opponent={fields.opponent} />

            <div
              className="poster-pitch"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                if (!onPlayerPosition) return

                event.preventDefault()

                const index = Number(
                  event.dataTransfer.getData('text/plain')
                )

                const rect = event.currentTarget.getBoundingClientRect()

                onPlayerPosition(
                  index,
                  Math.max(
                    10,
                    Math.min(
                      90,
                      ((event.clientX - rect.left) / rect.width) * 100
                    )
                  ),
                  Math.max(
                    12,
                    Math.min(
                      88,
                      ((event.clientY - rect.top) / rect.height) * 100
                    )
                  )
                )
              }}
            >
              <div className="pitch-circle" />
              <div className="pitch-half" />

              {lineup.slice(0, 10).map((player, index) => {
                const position = fields.playerPositions?.[String(index)]

                return (
                  <div
                    draggable={Boolean(onPlayerPosition)}
                    className={`pitch-player pitch-player-${index} ${
                      onPlayerPosition ? 'is-draggable' : ''
                    }`}
                    style={
                      position
                        ? {
                            left: `${position.x}%`,
                            top: `${position.y}%`
                          }
                        : undefined
                    }
                    onDragStart={(event) => {
                      if (onPlayerPosition) {
                        event.dataTransfer.setData(
                          'text/plain',
                          String(index)
                        )
                      }
                    }}
                    key={player.id}
                    title={
                      onPlayerPosition
                        ? 'Arrástrame para recolocarme'
                        : undefined
                    }
                  >
                    <LineupAvatar
                      photo={player.photo}
                      number={player.number}
                      showPhoto={fields.showLineupPhotos !== false}
                    />

                    <b>{player.displayName || player.name}</b>

                    <small className="pitch-number">
                      #{player.number}{player.position ? ` · ${player.position}` : ''}
                    </small>

                    {player.id === fields.goalkeeper && (
                      <i className="role-badge">POR</i>
                    )}
                  </div>
                )
              })}
            </div>
          </>
        )}

        {kind === 'result' && (
          <>
            <span className="poster-kicker">RESULTADO FINAL</span>
            <PosterHeading template={template} aspectRatio={fields.aspectRatio || 'stories'}>{title}</PosterHeading>

            <div className="poster-score">
              <div>
                <span>
                  {fields.homeTeam ||
                    (fields.teamLocation === 'home' ? club : 'LOCAL')}
                </span>

                {fields.showCrest &&
                  fields.teamLocation === 'home' &&
                  team.crest && (
                    <CrestImage
                      src={team.crest}
                      teamId={selectedTeamId}
                      alt="Escudo local"
                      size={scoreCrestSize}
                    />
                  )}

                {fields.teamLocation === 'away' &&
                  fields.opponentCrest && (
                    <CrestImage
                      src={fields.opponentCrest}
                      teamId={fields.opponentAfadeTeamId ?? undefined}
                      alt="Escudo local"
                      size={scoreCrestSize}
                    />
                  )}

                <b>{homeGoals}</b>
              </div>

              <i>—</i>

              <div>
                <span>
                  {fields.awayTeam ||
                    (fields.teamLocation === 'away' ? club : 'VISITANTE')}
                </span>

                {fields.showCrest &&
                  fields.teamLocation === 'away' &&
                  team.crest && (
                    <CrestImage
                      src={team.crest}
                      teamId={selectedTeamId}
                      alt="Escudo visitante"
                      size={scoreCrestSize}
                    />
                  )}

                {fields.teamLocation === 'home' &&
                  fields.opponentCrest && (
                    <CrestImage
                      src={fields.opponentCrest}
                      teamId={fields.opponentAfadeTeamId ?? undefined}
                      alt="Escudo visitante"
                      size={scoreCrestSize}
                    />
                  )}

                <b>{awayGoals}</b>
              </div>
            </div>

            {fields.scorers && (
              <div className="poster-scorers">
                <b>GOLEADORES</b>
                {fields.scorers
                  .split('\n')
                  .filter(Boolean)
                  .map((scorer, i) => (
                    <span key={i}>{scorer}</span>
                  ))}
              </div>
            )}
          </>
        )}

        {kind === 'standings' && (
          <>
            <span className="poster-kicker">
              CLASIFICACIÓN OFICIAL · GRUPO{' '}
              {fields.competition.replace(/^Grupo\s*/i, '') || '—'}
            </span>

            <PosterHeading template={template} aspectRatio={fields.aspectRatio || 'stories'}>{title}</PosterHeading>

            <div className="standing-list">
              {standingRows.map((row) => (
                <div
                  className={`standing-row ${fields.showCrest ? 'with-crest' : 'without-crest'} ${
                    Number(row.equipo_id) === selectedTeamId
                      ? 'standing-highlight'
                      : ''
                  }`}
                  key={row.equipo_id}
                >
                  <b className="standing-position">
                    {row.posicion ?? '—'}
                  </b>

                  {fields.showCrest && (
                    <CrestImage
                      src={imageUrl(row.equipo_imagen, '120x120')}
                      teamId={row.equipo_id}
                      alt={row.equipo_nombre}
                      size={standingCrestSize}
                    />
                  )}

                  <div className="standing-club">
                    <strong>{row.equipo_nombre.trim()}</strong>
                    <small>
                      J {row.j ?? '—'} · V {row.g ?? '—'} · E{' '}
                      {row.e ?? '—'} · D {row.p ?? '—'} · GF{' '}
                      {row.favor ?? '—'} · GC {row.contra ?? '—'}
                    </small>
                  </div>

                  <b className="standing-points">
                    {row.puntos ?? '—'}
                    <small>PTS</small>
                  </b>
                </div>
              ))}
            </div>
          </>
        )}

        {kind === 'mvp' && (
          <>
            <span className="poster-kicker">JUGADOR DEL PARTIDO</span>
            <PosterHeading template={template} aspectRatio={fields.aspectRatio || 'stories'}>{fields.headline.trim() || 'MVP'}</PosterHeading>

            <div className="poster-mvp">
              {fields.playerPhoto ? (
                <img
                  className="mvp-photo"
                  src={fields.playerPhoto}
                  alt={`Fotografía de ${fields.playerName}`}
                />
              ) : (
                <div className="mvp-silhouette-card">
                  <span className="mvp-fallback-accent" />
                  <div className="mvp-fallback-inner">
                    <Shield size={36} className="mvp-fallback-shield" />
                    <b className="mvp-fallback-number">{fields.playerNumber || '★'}</b>
                  </div>
                </div>
              )}

              <div className="mvp-name">
                {fields.playerName || 'NOMBRE DEL JUGADOR'}
              </div>

              <div className={`mvp-stats ${fields.stats ? 'has-stats' : 'mvp-highlight-label'}`}>
                {fields.stats || 'DESTACADO DEL PARTIDO'}
              </div>
            </div>

            <TeamMatchup club={club} opponent={fields.opponent} />
          </>
        )}

        {fields.message && (
          <p className="poster-message">{fields.message}</p>
        )}
        </div>
      </main>

      {fields.showSponsor && (fields.sponsorLogo || fields.sponsorName) && (
        <div className="poster-sponsor-bar">
          <small>PATROCINADOR OFICIAL</small>
          {fields.sponsorLogo ? (
            <img src={fields.sponsorLogo} alt={fields.sponsorName || 'Patrocinador'} />
          ) : (
            <strong>{fields.sponsorName}</strong>
          )}
        </div>
      )}

      <footer className="poster-footer">
        {kind === 'standings' ? (
          <b>{club}</b>
        ) : (
          <>
            <span>{fields.venue || club}</span>
            <span>
              {fields.showDate && formatDate(fields.date, fields.time)}
            </span>
            <b>{club}</b>
          </>
        )}
      </footer>
    </article>
  )
})

function TeamBadge({
  name,
  crest,
  teamId,
  template,
  size
}: {
  name: string
  crest: string
  teamId?: number | string
  template?: TemplateStyle
  size: number
}) {
  return (
    <div className={`poster-team-badge ${template ? `team-badge-${template}` : ''}`}>
      <div className="poster-team-badge-circle">
        {crest ? (
          <CrestImage
            src={crest}
            teamId={teamId}
            alt={`Escudo de ${name}`}
            size={size}
            ignorePositionAdjustment
          />
        ) : (
          <Shield size={45} />
        )}
      </div>

      <span className="poster-team-badge-name">{name}</span>
    </div>
  )
}

export default Poster
