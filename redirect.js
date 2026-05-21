(function () {
  // If the backend is running, send the user to the app.
  // Keep it gentle: if the server isn't running, the link remains.
  const target = "http://localhost:3000/";

  const link = document.getElementById("openLink");
  if (link) link.href = target;

  // Delay slightly so users can read the message if they want.
  setTimeout(() => {
    try {
      window.location.href = target;
    } catch {
      // ignore
    }
  }, 600);
})();
