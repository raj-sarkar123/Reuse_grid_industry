import Brand from "./Brand";
import Link from "next/link";
export default function Footer() {
  return (
    <footer className="site-footer">
      <div>
        <Brand />
        <p>Industrial material exchange</p>
      </div>
      {Object.entries({
        Discover: [
          ["Marketplace", "/marketplace"],
          ["Explore map", "/explore"],
          ["How it works", "/#how-it-works"],
        ],
        Workspace: [
          ["Dashboard", "/dashboard"],
          ["List a material", "/listings/new"],
          ["Messages", "/messages"],
        ],
        Account: [
          ["Company login", "/login"],
          ["Register", "/signup"],
          ["Company profile", "/company/profile"],
        ],
      }).map(([name, links]) => (
        <nav aria-label={name} key={name}>
          <span className="kicker">{name}</span>
          {links.map(([label, href]) => (
            <Link key={href} href={href} prefetch={false}>
              {label}
            </Link>
          ))}
        </nav>
      ))}
      <div className="col-span-full border-t border-border pt-5 flex justify-between">
        <span>© {new Date().getFullYear()} ReUseGrid</span>
        <a href="#top">Back to top ↑</a>
      </div>
    </footer>
  );
}
