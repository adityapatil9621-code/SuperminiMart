
import { ArrowRight, Leaf, ShieldCheck, Truck } from "lucide-react";

export default function Hero() {
  return (
    <section className="hero container">
      <div className="hero-content">
        <div className="eyebrow">
          <Leaf size={15} />
          GOOD FOOD. GOOD DAYS.
        </div>

        <h1>
          A little more
          <br />
          <span>freshness</span> in
          <br />
          every day.
        </h1>

        <p>
          Your neighbourhood grocery store, bringing fresh produce
          and everyday essentials closer to home.
        </p>

        <div className="hero-actions">
          <a href="#products" className="primary-button">
            Explore products <ArrowRight size={18} />
          </a>
          <a href="#categories" className="text-button">
            Browse categories
          </a>
        </div>

        <div className="hero-trust">
          <span><ShieldCheck size={17} /> Quality checked</span>
          <span><Truck size={17} /> Local delivery</span>
        </div>
      </div>

      <div className="hero-visual">
        <div className="hero-image">
          <img
            src="https://images.unsplash.com/photo-1542838132-92c53300491e?w=1200"
            alt="Fresh vegetables and produce at a grocery store"
          />
        </div>
        <div className="floating-note">
          <span className="note-icon">✦</span>
          <span>
            <strong>Fresh picks</strong>
            <small>Selected with care</small>
          </span>
        </div>
        <div className="hero-circle circle-one" />
        <div className="hero-circle circle-two" />
      </div>
    </section>
  );
}
