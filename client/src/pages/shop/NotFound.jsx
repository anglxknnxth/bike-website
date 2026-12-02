import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/ui';

export default function NotFound() {
  return (
    <div className="container-x py-16">
      <EmptyState icon="🛞" title="Page not found" text="Looks like this road does not go anywhere." action={<Link to="/" className="btn-primary">Back to home</Link>} />
    </div>
  );
}
