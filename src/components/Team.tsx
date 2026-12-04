import '../styles/team.css'

const members = [
  { name: 'Mohid Khan', portrait: 'mohid', palette: 'amber' },
  { name: 'Abdulalh Khan Swati', portrait: 'abdulalh', palette: 'blue' },
  { name: 'Fahad', portrait: 'fahad', palette: 'violet' },
] as const

export default function Team() {
  return <section id="team" className="cet-team cet-wrap" aria-labelledby="team-title">
    <h2 id="team-title">Meet the team</h2>
    <ul className="team-grid">
      {members.map((member, index) => <li className={`team-card team-${member.palette}`} key={member.portrait}>
        <div className="team-portrait">
          <img src={`/crew/${member.portrait}.png`} width="32" height="32" alt="" loading="lazy"/>
        </div>
        <div className="team-card-label">
          <p>Member {index + 1}</p>
          <h3>{member.name}</h3>
        </div>
      </li>)}
    </ul>
  </section>
}
