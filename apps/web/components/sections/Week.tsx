import { Placeholder } from '@/components/ui/Placeholder'
import { SectionHead } from '@/components/ui/SectionHead'
import { WEEK } from '@/content/week'

export function Week() {
  return (
    <section id="plan" className="plan-section" aria-labelledby="plan-title">
      <SectionHead id="plan-title" className="plan-head" miniClassName="plan-mini" tag="04 / Week" title="Plan with weather." mini="Your week, the forecast, and the outfit for each day — together." />
      <div className="week-film weather-week">
        {WEEK.map((d) => (
          <article key={d.day} className="weather-day">
            <div className="weather-head">
              <div>
                <div className="name">{d.day}</div>
                <div className="weather-info">{d.info}</div>
              </div>
              <div>
                <div className="weather-icon" aria-hidden="true">{d.icon}</div>
                <div className="weather-temp">{d.temp}</div>
              </div>
            </div>
            <div className="weather-photo"><Placeholder visual={d.visual} size="md" /></div>
            <div className="weather-foot"><span>{d.look}</span><span>planned</span></div>
          </article>
        ))}
      </div>
    </section>
  )
}
