const QUICK_LINKS = ['EDI Portal', 'CDS Portal', 'Treasury Calculators', 'Careers', 'Tenders']
const ABOUT_LINKS = ['About the Bank', 'Governance', 'Press Releases', 'Publications']

export function Footer() {
  return (
    <footer className="border-t border-border bg-navy-950 text-white">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-sm font-bold">Bank of Tanzania</p>
          <p className="mt-3 text-sm text-white/70">
            16 Jakaya Kikwete Road
            <br />
            40184, P.O Box 2303
            <br />
            Dodoma, Tanzania
          </p>
        </div>

        <div>
          <p className="text-sm font-semibold text-gold-400">Quick Links</p>
          <ul className="mt-3 flex flex-col gap-2 text-sm text-white/70">
            {QUICK_LINKS.map((link) => (
              <li key={link}>
                <a href="#" className="hover:text-gold-400">
                  {link}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-sm font-semibold text-gold-400">About</p>
          <ul className="mt-3 flex flex-col gap-2 text-sm text-white/70">
            {ABOUT_LINKS.map((link) => (
              <li key={link}>
                <a href="#" className="hover:text-gold-400">
                  {link}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-sm font-semibold text-gold-400">Working Hours</p>
          <p className="mt-3 text-sm text-white/70">
            Monday &ndash; Friday
            <br />
            08:00 &ndash; 16:00
          </p>
        </div>
      </div>

      <div className="border-t border-white/10 px-4 py-4 text-center text-xs text-white/50">
        &copy; {new Date().getFullYear()} Bank of Tanzania. All rights reserved.
      </div>
    </footer>
  )
}
