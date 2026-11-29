import { Link } from 'react-router-dom';
import Logo from '../components/Logo';

export default function NotFound() {
  return (
    <div className="notfound">
      <Logo color="brown" />
      <h1>Page not found</h1>
      <p>Sorry, we couldn’t find the page you were looking for.</p>
      <div className="notfound-buttons">
        <Link to="/dashboard" className="btn-primary">Go to Dashboard</Link>
        <Link to="/" className="btn-secondary">Back to Home</Link>
      </div>
    </div>
  );
}