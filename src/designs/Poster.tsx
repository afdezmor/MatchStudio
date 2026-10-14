import { forwardRef, useState } from 'react'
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
  photo: string
  number: number
  showPhoto: boolean
}) {
  const [failedPhoto, setFailedPhoto] = useState('')
  const hasPhoto = showPhoto && Boolean(photo) && failedPhoto !== photo

  return (
    <span className={`pitch-avatar ${hasPhoto ? 'has-photo' : ''}`}>
      {hasPhoto ? (
        <img src={photo} alt="" onError={() => setFailedPhoto(photo)} />
      ) : (
        <b aria-hidden="true">{number || '•'}</b>
      )}
    </span>
  )
}

const Poster = forwardRef<HTMLElement, Props>(function Poster(
  { kind, template, fields, team, standings = [], onPlayerPosition },
  ref
) {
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

  return (
    <article
      ref={ref}
      className={`poster-art poster-${template} poster-kind-${kind}`}
      style={colors}
    >
      <div className="poster-shape poster-shape-one" />
      <div className="poster-shape poster-shape-two" />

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
        <small>FUTSAL CLUB</small>
        <b>MS / 01</b>
      </header>

      <main className="poster-content">
        <span className="poster-overline">
          {fields.competition || 'TEMPORADA 26 / 27'}
          {fields.round ? ` · ${fields.round}` : ''}
        </span>

        {kind === 'matchday' && (
          <>
            <span className="poster-kicker">
              {fields.teamLocation === 'home'
                ? 'PRÓXIMO PARTIDO · LOCAL'
                : 'PRÓXIMO PARTIDO · VISITANTE'}
            </span>

            <h1>
              {title === 'MATCHDAY' ? (
                <>
                  MATCH
                  <br />
                  DAY
                </>
              ) : (
                title
              )}
            </h1>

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
              />
            </div>
          </>
        )}

        {kind === 'callup' && (
          <>
            <span className="poster-kicker">CONVOCATORIA</span>
            <h1>{title}</h1>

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
            <h1>{title}</h1>

            <div className="mvp-matchup">
              <span>{club}</span>
              <b>VS</b>
              <span>{fields.opponent || 'RIVAL'}</span>
            </div>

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
            <h1>{title}</h1>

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
                      size={86}
                    />
                  )}

                {fields.teamLocation === 'away' &&
                  fields.opponentCrest && (
                    <CrestImage
                      src={fields.opponentCrest}
                      teamId={fields.opponentAfadeTeamId ?? undefined}
                      alt="Escudo local"
                      size={86}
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
                      size={86}
                    />
                  )}

                {fields.teamLocation === 'home' &&
                  fields.opponentCrest && (
                    <CrestImage
                      src={fields.opponentCrest}
                      teamId={fields.opponentAfadeTeamId ?? undefined}
                      alt="Escudo visitante"
                      size={86}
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

            <h1>{title}</h1>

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
                      size={30}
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
            <h1>{fields.headline.trim() || 'MVP'}</h1>

            <div className="poster-mvp">
              {fields.playerPhoto ? (
                <img
                  className="mvp-photo"
                  src={fields.playerPhoto}
                  alt={`Fotografía de ${fields.playerName}`}
                />
              ) : (
                <div className="mvp-number">
                  {fields.playerNumber || '00'}
                </div>
              )}

              <div className="mvp-name">
                {fields.playerName || 'NOMBRE DEL JUGADOR'}
              </div>

              <div className={`mvp-stats ${fields.stats ? 'has-stats' : 'mvp-highlight-label'}`}>
                {fields.stats || 'DESTACADO DEL PARTIDO'}
              </div>
            </div>

            <div className="poster-match-line">
              {club}
              {fields.opponent && (
                <>
                  {' '}
                  <b>VS</b> {fields.opponent}
                </>
              )}
            </div>
          </>
        )}

        {fields.message && (
          <p className="poster-message">{fields.message}</p>
        )}
      </main>

      <footer className="poster-footer">
        {kind === 'standings' ? (
          <b>{club}</b>
        ) : (
          <>
            <span>{fields.venue || 'MATCHSTUDIO'}</span>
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
  teamId
}: {
  name: string
  crest: string
  teamId?: number
}) {
  return (
    <div className="poster-team-badge">
      <div className="poster-team-badge-circle">
        {crest ? (
          <CrestImage
            src={crest}
            teamId={teamId}
            alt={`Escudo de ${name}`}
            size={84}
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
