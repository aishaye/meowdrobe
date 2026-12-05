import { Nav } from '@/components/sections/Nav'
import { Hero } from '@/components/sections/Hero'
import { Marquee } from '@/components/ui/Marquee'
import { LookLab } from '@/components/sections/LookLab'
import { Archive } from '@/components/sections/Archive'
import { StyleMemory } from '@/components/sections/StyleMemory'
import { Week } from '@/components/sections/Week'
import { StyleQuiz } from '@/components/sections/StyleQuiz'
import { Footer } from '@/components/sections/Footer'
import { MobileQuizCta } from '@/components/sections/MobileQuizCta'
import { MARQUEE_ITEMS } from '@/content/site'

const rawShowCountFrom = process.env.WAITLIST_SHOW_COUNT_FROM
const parsedShowCountFrom = Number(rawShowCountFrom)
const showCountFrom = rawShowCountFrom && Number.isFinite(parsedShowCountFrom) && parsedShowCountFrom >= 0 ? parsedShowCountFrom : 50

export default function Page() {
  return (
    <>
      <Nav />
      <main>
        {/* Как в прототипе V15: секции в контейнере 1200px, квиз на всю ширину */}
        <div className="site">
          <Hero />
          <Marquee items={MARQUEE_ITEMS} />
          <LookLab />
          <Archive />
          <StyleMemory />
          <Week />
        </div>
        <StyleQuiz showCountFrom={showCountFrom} />
      </main>
      <Footer />
      <MobileQuizCta />
    </>
  )
}
