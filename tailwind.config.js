/** @type {import('tailwindcss').Config} */
module.exports = {
  // סורק גם את ה-HTML וגם את server.js, כי חלק ממחלקות Tailwind
  // מוגדרות בתוך תוכן המודולים שנשלח מהשרת.
  content: ["./index.html", "./admin.html", "./server.js"],
  theme: { extend: {} },
  plugins: []
};
