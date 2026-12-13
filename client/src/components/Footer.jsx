
import { Leaf, Heart, ShieldCheck, Truck } from "lucide-react";

export default function Footer() {
  return (
    <>
      <section className="benefits-section" id="benefits">
        <div className="container">
          <div className="section-heading centered">
            <div>
              <span className="section-kicker">THE SUPER MINI MART PROMISE</span>
              <h2>Shopping that feels closer to home.</h2>
            </div>
          </div>

          <div className="benefits-grid">
            <div className="benefit">
              <span><Leaf /></span>
              <h3>Freshness first</h3>
              <p>Everyday essentials selected with quality in mind.</p>
            </div>
            <div className="benefit">
              <span><Heart /></span>
              <h3>Neighbourhood care</h3>
              <p>A local store experience built around your needs.</p>
            </div>
            <div className="benefit">
              <span><ShieldCheck /></span>
              <h3>Trusted quality</h3>
              <p>Careful handling and attention to your groceries.</p>
            </div>
            <div className="benefit">
              <span><Truck /></span>
              <h3>Convenient shopping</h3>
              <p>Choose home delivery or collect your order from the store.</p>
            </div>
          </div>
        </div>
      </section>

      <footer className="footer" id="footer">
        <div className="container footer-inner">
          <a href="/" className="brand footer-brand">
            <span className="brand-mark">S</span>
            <span>
              <strong>Super Mini Mart</strong>
              <small>EVERYDAY FRESHNESS</small>
            </span>
          </a>
          <p>Your neighbourhood store for everyday essentials.</p>
          <span className="copyright">
            © {new Date().getFullYear()} Super Mini Mart. All rights reserved.
          </span>
        </div>
      </footer>
    </>
  );
}
