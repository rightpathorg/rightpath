import './globals.css';
import DynamicLighting from '../components/DynamicLighting';

const MATERIAL_ICONS_URL =
  'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0..1,0&icon_names=add,arrow_forward,auto_stories,badge,call,celebration,check_circle,close,diversity_1,diversity_3,elderly,favorite,format_quote,hub,location_on,lock,mail,medical_services,menu,nature,policy,restaurant,school,star,terminal,verified,verified_user,volunteer_activism,work&display=swap';

export const metadata = {
  title: 'RightPath NGO | Bridging Hope & Dignity | हर ज़िंदगी को मिले एक नई पहचान',
  description: 'RightPath NGO provides grassroots street education, wholesome daily nutrition, free medical health clinics, and vocational livelihoods for underprivileged children and families across Delhi NCR. 100% Tax Deductible under Sec 80G.',
  icons: {
    icon: '/images/rightpath_logo_sm.png',
  },
  openGraph: {
    title: 'RightPath NGO - Empowering Children & Communities',
    description: 'Dedicated to nurturing identity, providing quality education, and enabling health equity across underserved communities.',
    images: ['/images/rightpath_logo_sm.png'],
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="scroll-smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://lh3.googleusercontent.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400&display=swap"
          rel="stylesheet"
        />
        <link href={MATERIAL_ICONS_URL} rel="stylesheet" />
      </head>
      <body className="bg-surface font-sans text-on-surface antialiased selection:bg-accent-sprout selection:text-primary relative min-h-screen">
        <DynamicLighting />
        {children}
      </body>
    </html>
  );
}
