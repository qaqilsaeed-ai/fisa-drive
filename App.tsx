/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Toaster } from 'sonner';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Courses from './components/Courses';
import Instructor from './components/Instructor';
import HowItWorks from './components/HowItWorks';
import WhyChooseUs from './components/WhyChooseUs';
import Testimonials from './components/Testimonials';
import Pricing from './components/Pricing';
import SpecialOffer from './components/SpecialOffer';
import Areas from './components/Areas';
import FAQ from './components/FAQ';
import Contact from './components/Contact';
import Footer from './components/Footer';
import StudentResources from './components/StudentResources';

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <Toaster position="top-center" richColors />
      <Navbar />
      <main>
        <Hero />
        <Courses />
        <Instructor />
        <HowItWorks />
        <WhyChooseUs />
        <Testimonials />
        <Pricing />
        <SpecialOffer />
        <Areas />
        <StudentResources />
        <FAQ />
        <Contact />
      </main>
      <Footer />
    </div>
  );
}

