import { Link } from 'react-router-dom';
import logoImg from '../assets/logo.png';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
}

// PNG is 1536×1024 with transparent background.
// Badge occupies: x=20%–75%, y=37%–53% → aspect ratio 5.17:1
// Sizes below match that ratio so the badge fills the box without cropping.
const configs = {
  sm: { width: 200, height: 39 },
  md: { width: 248, height: 48 },
  lg: { width: 310, height: 60 },
};

export default function Logo({ size = 'md' }: LogoProps) {
  const { width, height } = configs[size];

  return (
    <Link
      to="/"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      style={{ display: 'inline-flex', textDecoration: 'none', flexShrink: 0 }}
    >
      <img
        src={logoImg}
        alt="MOTORELM — Join the Bikers Realm"
        style={{
          width,
          height,
          objectFit: 'cover',
          // Center view on the badge (badge center: 47.4% horizontal, 44.7% vertical)
          objectPosition: '47% 45%',
          display: 'block',
        }}
      />
    </Link>
  );
}
