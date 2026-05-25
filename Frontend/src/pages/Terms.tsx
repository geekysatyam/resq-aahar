import { Link } from "react-router-dom";

const Terms = () => (
  <main className="min-h-screen bg-background">
    <div className="container mx-auto px-4 py-12 max-w-3xl">
      <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
        Back to home
      </Link>
      <h1 className="mt-4 text-3xl font-extrabold">Terms of Use</h1>
      <p className="mt-4 text-muted-foreground">
        This is a placeholder terms of use page. Replace this content with your official terms
        before production release.
      </p>
      <p className="mt-3 text-muted-foreground">
        By using ResQaahar, you agree to follow local food safety guidelines and provide accurate
        information about donations, availability, and deliveries.
      </p>
    </div>
  </main>
);

export default Terms;
