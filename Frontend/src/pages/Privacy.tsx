import { Link } from "react-router-dom";

const Privacy = () => (
  <main className="min-h-screen bg-background">
    <div className="container mx-auto px-4 py-12 max-w-3xl">
      <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
        Back to home
      </Link>
      <h1 className="mt-4 text-3xl font-extrabold">Privacy Policy</h1>
      <p className="mt-4 text-muted-foreground">
        This is a placeholder privacy policy. Replace this content with your official policy
        before production release.
      </p>
      <p className="mt-3 text-muted-foreground">
        We collect only the data required to operate ResQaahar, including account details,
        donation activity, and location data used for matching pickups and deliveries.
      </p>
      <p className="mt-3 text-muted-foreground">
        Contact us if you need a data export or deletion request.
      </p>
    </div>
  </main>
);

export default Privacy;
