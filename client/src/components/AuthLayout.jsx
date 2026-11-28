import { Link } from 'react-router-dom';
import Logo from './Logo';

// Brown panel on the left, form on the right. Used by Login and Register.
export default function AuthLayout({ tagline, text, title, children }) {
  return (
    <div className="auth-page">
      <div className="auth-left">
        <Logo />
        <h1 className="auth-tagline">{tagline}</h1>
        <p className="auth-text">{text}</p>
      </div>
      <div className="auth-right">
        <div className="auth-box">
          <Link to="/" className="auth-back">Back to Home</Link>
          <h1 className="page-title">{title}</h1>
          {children}
        </div>
      </div>
    </div>
  );
}