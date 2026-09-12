import { GuillocheField } from "@/components/GuillocheField";
import { Hero } from "@/components/Hero";
import { ThemeToggle } from "@/components/ThemeToggle";
import { MailingList } from "@/components/MailingList";
import { HomeMark } from "@/components/Mark";

export default function Landing() {
  return (
    <>
      <GuillocheField />
      <main className="landing">
        <header className="landing__top">
          <span>munerate</span>
          <HomeMark />
          <span className="landing__hide-sm">AI&apos;s Financial Core</span>
        </header>

        <Hero />

        <footer className="landing__bottom">
          <span className="landing__hide-sm">© {new Date().getFullYear()} munerate</span>
          <ThemeToggle />
          <MailingList />
        </footer>
      </main>
    </>
  );
}
