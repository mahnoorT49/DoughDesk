import peach from '../assets/logo-peach.png';
import brown from '../assets/logo-brown.png';

// color="peach" for brown backgrounds (default), color="brown" for cream backgrounds
export default function Logo({ color = 'peach' }) {
  return <img className="logo-img" src={color === 'brown' ? brown : peach} alt="DoughDesk" />;
}