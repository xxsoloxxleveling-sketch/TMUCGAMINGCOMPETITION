import '../styles/team.css'

const members = [
  { name: 'Mohid Khan', portrait: 'mohid', palette: 'amber' },
  { name: 'Abdullah Khan Swati', portrait: 'abdulalh', palette: 'blue' },
  { name: 'Fahad', portrait: 'fahad', palette: 'violet' },
  { name: 'Mohsin Khan', portrait: null, initials: 'MK', palette: 'green' },
  { name: 'Mudasir', portrait: null, initials: 'M', palette: 'rose' },
] as const

export default function Team() {
  return <section id="team" className="cet-team cet-wrap" aria-labelledby="team-title">
    <h2 id="team-title">Meet the team</h2>
    <article className="team-card team-lead" aria-labelledby="team-lead-name">
      <div className="team-portrait">
        <img src="/crew/jazib.png" width="32" height="32" alt="" loading="lazy"/>
      </div>
      <div className="team-card-label">
        <p>Team head</p>
        <h3 id="team-lead-name">Jazib e Nazar</h3>
        <span className="team-lead-role">POC CET</span>
      </div>
    </article>
    <ul className="team-grid">
      {members.map((member, index) => <li className={`team-card team-${member.palette}`} key={member.name}>
        <div className="team-portrait">
          {member.portrait ? <img src={`/crew/${member.portrait}.png`} width="32" height="32" alt="" loading="lazy"/> : <span className="team-initials" aria-hidden="true">{member.initials}</span>}
        </div>
        <div className="team-card-label">
          <p>Member {index + 1}</p>
          <h3>{member.name}</h3>
        </div>
      </li>)}
    </ul>
  </section>
}
