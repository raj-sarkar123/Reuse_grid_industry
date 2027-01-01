import featured from "./featured.demo.json";
import Link from "next/link";
import Snapshot from "./Snapshot";
import FAQ from "./FAQ";
import Footer from "@/components/Footer";
import Journey from "./Journey";
import Hero from "./Hero";
import { ArrowUpRight } from "lucide-react";
const process = [
  [
    "List your surplus",
    "Publish the material grade, quantity and pickup location. Choose how precisely to share the location.",
    "/listings/new",
  ],
  [
    "Find a local source",
    "Compare lots by specification and price, then use the map to check the pickup area.",
    "/explore",
  ],
  [
    "Agree on the details",
    "Send a quantity request to the seller. Keep specifications, timing and collection arrangements in one conversation.",
    "/messages",
  ],
];
export default function Landing() {
  return (
    <>
      <main className="landing">
        <Hero />
        <Journey />
        <section id="materials" className="spread">
          <header className="editorial-heading text-center" data-reveal>
            <p className="kicker">Material directory</p>
            <h2 className="text-editorial">
              <span data-step className="block">
                A second life for{" "}
              </span>
              <span data-step className="block">
                industrial materials.
              </span>
            </h2>
          </header>
          <div className="grid gap-3 md:grid-cols-3" data-reveal>
            {featured.map((item, i) => (
              <Link
                className="category-cover"
                key={item.title}
                href="/marketplace"
                data-step
              >
                <img src={item.image} loading="lazy" alt="" />
                <div>
                  <span className="kicker">0{i + 1}</span>
                  <h3>{item.category}</h3>
                </div>
                <ArrowUpRight />
              </Link>
            ))}
          </div>
          <div className="category-band">
            {[
              "Wood and Timber",
              "Paper and Cardboard",
              "Rubber",
              "Glass",
              "Agricultural By-products",
            ].map((label) => (
              <Link key={label} href="/marketplace">
                {label}
              </Link>
            ))}
            <Link href="/marketplace">
              All categories <ArrowUpRight size={15} />
            </Link>
          </div>
        </section>
        <section id="how-it-works" className="process">
          <div className="spread">
            <p className="kicker">
              <i /> How REVOLTA works
            </p>
            <h2 className="text-editorial" data-reveal>
              From surplus
              <br />
              to supply.
            </h2>
            <div data-reveal>
              {process.map(([name, description, href], i) => (
                <Link href={href} key={name} data-step>
                  <span className="kicker">0{i + 1}</span>
                  <h3>{name}</h3>
                  <p>{description}</p>
                  <ArrowUpRight />
                </Link>
              ))}
            </div>
          </div>
        </section>
        <section className="spread">
          <p className="kicker">Platform snapshot · Demo metrics</p>
          <Snapshot />
        </section>
        <FAQ />
        <section className="outro">
          <div data-reveal>
            <h2 className="text-editorial">
              Ready to give materials a second life?
            </h2>
            <Link
              href="/signup"
              className="company-button inline-flex items-center gap-5 mt-8"
            >
              Register your company <ArrowUpRight size={18} />
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
