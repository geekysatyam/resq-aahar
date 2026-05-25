import { Link } from "react-router-dom";

const Contact = () => (
  <main className="min-h-screen bg-background">
    <div className="container mx-auto px-4 py-12 max-w-3xl">
      <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
        Back to home
      </Link>
      <h1 className="mt-4 text-3xl font-extrabold">Contact</h1>
      <p className="mt-4 text-muted-foreground">
        Need help or want to partner? Reach us at
        {" "}
        <a className="text-primary hover:underline" href="mailto:hello@resqaahar.org">
          hello@resqaahar.org
        </a>
        .
      </p>
      <p className="mt-3 text-muted-foreground">
        For urgent operational issues, please include your role and city in the email subject.
      </p>
    </div>
  </main>
);

export default Contact;
