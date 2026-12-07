import { Link } from 'react-router-dom';
import logoImg from '../assets/logo.webp';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
}

// logo.webp (680×132, ~12 KB) is pre-cropped from assets-src/logo.png to the
// exact area previously shown (full width, y 31.8%–61.1%) → ratio ≈ 5.15:1,
// matching the boxes below. Re-export it from the original if the logo changes.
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
        width={width}
        height={height}
        decoding="async"
        style={{
          width,
          height,
          objectFit: 'cover',
          display: 'block',
        }}
      />
    </Link>
  );
}
