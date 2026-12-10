import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Phone, Mail, User, MapPin, Send, MessageCircle, Calendar as CalendarIcon, Clock, LogIn, LogOut, X, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from './ui/button';
import { toast } from 'sonner';
import { DayPicker } from 'react-day-picker';
import { format, addDays, isBefore, startOfToday } from 'date-fns';
import { auth, db, signInWithGoogle, logout } from '../firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { collection, addDoc, serverTimestamp, doc, setDoc, onSnapshot, query, where } from 'firebase/firestore';

export default function Contact() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(addDays(new Date(), 1));
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address1: '',
    address2: '',
    city: 'Sheffield',
    postcode: '',
    service: 'Manual Lessons'
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        setFormData(prev => ({
          ...prev,
          name: currentUser.displayName || prev.name,
          email: currentUser.email || prev.email
        }));
        
        // Save user profile to Firestore
        setDoc(doc(db, 'users', currentUser.uid), {
          uid: currentUser.uid,
          email: currentUser.email,
          displayName: currentUser.displayName,
          photoURL: currentUser.photoURL,
          role: 'user'
        }, { merge: true });
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!selectedDate) return;
    
    setIsLoadingSlots(true);
    const dateStr = format(selectedDate, 'yyyy-MM-dd');
    const q = query(collection(db, 'availability'), where('date', '==', dateStr));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const booked = snapshot.docs.map(doc => doc.data().time);
      setBookedSlots(booked);
      setIsLoadingSlots(false);
      
      // Reset selected time if it's now booked
      if (selectedTime && booked.includes(selectedTime)) {
        setSelectedTime('');
        toast.info("The slot you selected was just booked. Please pick another one.");
      }
    }, (error) => {
      console.error("Availability listener error:", error);
      setIsLoadingSlots(false);
    });
    
    return () => unsubscribe();
  }, [selectedDate]);

  const timeSlots = [
    '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'
  ];

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    if (!selectedDate) {
      toast.error("Please select a preferred date.");
      return;
    }
    
    if (!selectedTime) {
      toast.error("Please select a preferred time.");
      return;
    }

    setShowConfirmDialog(true);
  };

  const confirmBooking = async () => {
    setShowConfirmDialog(false);
    setIsSubmitting(true);
    
    try {
      const bookingData = {
        ...formData,
        userId: user?.uid || null,
        date: format(selectedDate!, 'yyyy-MM-dd'),
        time: selectedTime,
        createdAt: serverTimestamp()
      };

      // 1. Save to Firestore
      const bookingRef = await addDoc(collection(db, 'bookings'), bookingData);
      
      // 2. Save to Availability (for real-time check)
      const slotId = `${bookingData.date}_${bookingData.time}`;
      await setDoc(doc(db, 'availability', slotId), {
        date: bookingData.date,
        time: bookingData.time,
        bookingId: bookingRef.id
      });

      // 3. Submit to Formspree
      const formspreeData = new FormData();
      Object.entries(bookingData).forEach(([key, value]) => {
        formspreeData.append(key, value as string);
      });

      const response = await fetch("https://formspree.io/f/xeepkyzp", {
        method: "POST",
        body: formspreeData,
        headers: {
          'Accept': 'application/json'
        }
      });
      
      if (response.ok) {
        toast.success("Booking Request Received!", {
          description: `We've scheduled your preferred slot for ${format(selectedDate!, 'PPP')} at ${selectedTime}. Kaz will confirm shortly.`
        });

        setFormData({
          name: user?.displayName || '',
          email: user?.email || '',
          phone: '',
          address1: '',
          address2: '',
          city: 'Sheffield',
          postcode: '',
          service: 'Manual Lessons'
        });
        setSelectedTime('');
      } else {
        toast.error("There was a problem with the notification, but your booking is saved in our database.");
      }
    } catch (error) {
      console.error("Booking error:", error);
      toast.error("Oops! There was a problem processing your booking.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="contact" className="py-20 lg:py-28">
      <div className="container">
        <motion.div 
          className="text-center mb-14"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <span className="text-amber font-semibold text-sm tracking-wider uppercase">
            Contact Us
          </span>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-charcoal mt-2 mb-4">
            Ready to <span className="text-amber">Start?</span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto text-lg">
            Contact us today to book your first lesson or get more information about our services.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-5 gap-10 lg:gap-12">
          {/* Info Column */}
          <motion.div 
            className="lg:col-span-2 space-y-6"
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <div className="bg-charcoal rounded-sm p-6">
              <h3 className="font-display text-white text-xl font-semibold mb-6">Get in Touch</h3>
              
              <div className="space-y-5">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-sm bg-amber/10 flex items-center justify-center shrink-0">
                    <Phone className="w-5 h-5 text-amber" />
                  </div>
                  <div>
                    <p className="text-white/50 text-xs uppercase tracking-wider mb-0.5">Phone</p>
                    <a href="tel:07429494921" className="text-white hover:text-amber transition-colors font-medium block">
                      07429 494 921
                    </a>
                    <a href="tel:07533322689" className="text-white hover:text-amber transition-colors font-medium block">
                      07533 322 689
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-sm bg-amber/10 flex items-center justify-center shrink-0">
                    <User className="w-5 h-5 text-amber" />
                  </div>
                  <div>
                    <p className="text-white/50 text-xs uppercase tracking-wider mb-0.5">Your Instructor</p>
                    <p className="text-white font-medium">Kaz</p>
                  </div>
                </div>

                <a href="mailto:kaqilsaeed@gmail.com" className="flex items-start gap-3 group">
                  <div className="w-10 h-10 rounded-sm bg-amber/10 flex items-center justify-center shrink-0">
                    <Mail className="w-5 h-5 text-amber" />
                  </div>
                  <div>
                    <p className="text-white/50 text-xs uppercase tracking-wider mb-0.5">Email</p>
                    <p className="text-white group-hover:text-amber transition-colors font-medium">kaqilsaeed@gmail.com</p>
                  </div>
                </a>

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-sm bg-amber/10 flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5 text-amber" />
                  </div>
                  <div>
                    <p className="text-white/50 text-xs uppercase tracking-wider mb-0.5">Service Areas</p>
                    <p className="text-white font-medium">Sheffield & Rotherham</p>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-white/10">
                <Button 
                  className="w-full bg-[#25D366] hover:bg-[#1da851] text-white font-display font-semibold uppercase tracking-wider text-sm h-12"
                  onClick={() => window.open('https://wa.me/447429494921?text=Hi%20Kaz%2C%20I%27d%20like%20to%20book%20a%20driving%20lesson', '_blank')}
                >
                  <MessageCircle className="w-5 h-5 mr-2" />
                  Book via WhatsApp
                </Button>
              </div>
            </div>

            <div className="bg-amber rounded-sm p-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center">
                  <span className="font-display text-charcoal text-3xl font-bold block">1000+</span>
                  <span className="text-charcoal/70 text-sm">
                    Students Passed
                  </span>
                </div>
                <div className="text-center">
                  <span className="font-display text-charcoal text-3xl font-bold block">98%</span>
                  <span className="text-charcoal/70 text-sm">
                    Pass Rate
                  </span>
                </div>
                <div className="text-center">
                  <span className="font-display text-charcoal text-3xl font-bold block">15+</span>
                  <span className="text-charcoal/70 text-sm">
                    Expert Instructors
                  </span>
                </div>
                <div className="text-center">
                  <span className="font-display text-charcoal text-3xl font-bold block">4.9</span>
                  <span className="text-charcoal/70 text-sm">
                    Star Rating
                  </span>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Form Column */}
          <motion.div 
            className="lg:col-span-3"
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            <div className="bg-white border border-border rounded-sm p-6 lg:p-8 mb-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h3 className="font-display text-charcoal text-xl font-semibold">
                    1. Select Date & Time
                  </h3>
                  <p className="text-sm text-muted-foreground">Pick a slot that works for you</p>
                </div>
                {!user ? (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="border-amber text-charcoal hover:bg-amber/10"
                    onClick={signInWithGoogle}
                  >
                    <LogIn className="w-4 h-4 mr-2" />
                    Sign in for faster booking
                  </Button>
                ) : (
                  <div className="flex items-center gap-3">
                    <div className="text-right hidden sm:block">
                      <p className="text-xs font-bold text-charcoal">{user.displayName}</p>
                      <button onClick={logout} className="text-[10px] text-amber hover:underline uppercase font-bold">Sign Out</button>
                    </div>
                    {user.photoURL && (
                      <img src={user.photoURL} alt={user.displayName || ''} className="w-8 h-8 rounded-full border border-amber" />
                    )}
                  </div>
                )}
              </div>

              <div className="grid md:grid-cols-2 gap-8">
                <div className="flex justify-center bg-charcoal/5 p-4 rounded-sm">
                  <DayPicker
                    mode="single"
                    selected={selectedDate}
                    onSelect={setSelectedDate}
                    disabled={{ before: addDays(new Date(), 1) }}
                    className="rdp-custom"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-charcoal font-bold">
                      <Clock className="w-4 h-4 text-amber" />
                      <span>Available Slots</span>
                    </div>
                    {isLoadingSlots && (
                      <div className="flex items-center gap-2 text-[10px] text-muted-foreground uppercase tracking-widest">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Live
                      </div>
                    )}
                  </div>

                  {/* Availability Legend */}
                  <div className="mb-6 p-4 bg-charcoal/5 rounded-sm border border-charcoal/10">
                    <p className="text-[10px] uppercase font-black text-charcoal/40 tracking-[0.2em] mb-3">Availability Key</p>
                    <div className="flex flex-wrap gap-x-6 gap-y-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-4 h-4 rounded-sm bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        </div>
                        <span className="text-xs font-bold text-charcoal/80">Available</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <div className="w-4 h-4 rounded-sm bg-rose-50 border border-rose-200 flex items-center justify-center">
                          <div className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                        </div>
                        <span className="text-xs font-bold text-charcoal/80">Booked</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <div className="w-4 h-4 rounded-sm bg-amber border border-charcoal/20 flex items-center justify-center">
                          <div className="w-1.5 h-1.5 rounded-full bg-charcoal/40" />
                        </div>
                        <span className="text-xs font-bold text-charcoal/80">Selected</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 xl:grid-cols-3 gap-2">
                    {timeSlots.map((time) => {
                      const isBooked = bookedSlots.includes(time);
                      const isSelected = selectedTime === time;
                      
                      return (
                        <button
                          key={time}
                          type="button"
                          disabled={isBooked || isLoadingSlots}
                          onClick={() => setSelectedTime(time)}
                          className={`group relative py-3 px-4 rounded-sm text-sm font-bold transition-all duration-300 border-2 ${
                            isSelected
                              ? 'bg-amber border-amber text-charcoal shadow-lg -translate-y-1' 
                              : isBooked
                                ? 'bg-rose-50 border-rose-100 text-rose-300 cursor-not-allowed'
                                : 'bg-emerald-50 border-emerald-100 text-emerald-700 hover:border-emerald-500 hover:bg-emerald-100 hover:-translate-y-0.5'
                          }`}
                        >
                          <div className="flex flex-col items-center">
                            <span>{time}</span>
                            <span className={`text-[8px] uppercase tracking-tighter mt-0.5 ${
                              isSelected ? 'text-charcoal/60' : isBooked ? 'text-rose-300' : 'text-emerald-600/60'
                            }`}>
                              {isSelected ? 'Selected' : isBooked ? 'Booked' : 'Available'}
                            </span>
                          </div>
                          
                          {isBooked && (
                            <div className="absolute top-1 right-1">
                              <AlertCircle className="w-3 h-3 text-rose-400" />
                            </div>
                          )}
                          {!isBooked && !isSelected && (
                            <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  
                  {selectedDate && selectedTime && (
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="mt-6 p-4 bg-amber border-2 border-charcoal rounded-sm shadow-[4px_4px_0px_0px_rgba(18,18,18,1)]"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-sm bg-charcoal flex items-center justify-center shrink-0">
                          <CalendarIcon className="w-5 h-5 text-amber" />
                        </div>
                        <div>
                          <p className="text-[10px] uppercase font-bold text-charcoal/60 tracking-widest leading-none mb-1">Your Selected Slot</p>
                          <p className="text-charcoal font-display font-bold text-lg leading-none">
                            {format(selectedDate, 'EEE, MMM do')} @ {selectedTime}
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </div>
              </div>
            </div>

            <form 
              onSubmit={handleSubmit}
              className="bg-white border border-border rounded-sm p-6 lg:p-8 space-y-5"
            >
              <h3 className="font-display text-charcoal text-xl font-semibold mb-2">
                2. Your Details
              </h3>

              <div>
                <label className="block text-sm font-medium text-charcoal mb-1.5">
                  Full Name *
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input 
                    type="text" 
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required 
                    className="w-full pl-10 pr-4 py-3 border border-border rounded-sm text-sm focus:outline-none focus:ring-2 focus:ring-amber/50 focus:border-amber transition-colors bg-background"
                    placeholder="John Doe"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-1.5">
                    Email *
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input 
                      type="email" 
                      name="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      required
                      className="w-full pl-10 pr-4 py-3 border border-border rounded-sm text-sm focus:outline-none focus:ring-2 focus:ring-amber/50 focus:border-amber transition-colors bg-background"
                      placeholder="john@example.com"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-1.5">
                    Phone *
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input 
                      type="tel" 
                      name="phone"
                      value={formData.phone}
                      onChange={handleInputChange}
                      required
                      className="w-full pl-10 pr-4 py-3 border border-border rounded-sm text-sm focus:outline-none focus:ring-2 focus:ring-amber/50 focus:border-amber transition-colors bg-background"
                      placeholder="07429 494 921"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-charcoal mb-1.5">
                  Address Line 1
                </label>
                <input 
                  type="text" 
                  name="address1"
                  value={formData.address1}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-border rounded-sm text-sm focus:outline-none focus:ring-2 focus:ring-amber/50 focus:border-amber transition-colors bg-background"
                  placeholder="House number and street"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-1.5">
                    City
                  </label>
                  <input 
                    type="text" 
                    name="city"
                    value={formData.city}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-border rounded-sm text-sm focus:outline-none focus:ring-2 focus:ring-amber/50 focus:border-amber transition-colors bg-background"
                    placeholder="Sheffield"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-1.5">
                    Postcode
                  </label>
                  <input 
                    type="text" 
                    name="postcode"
                    value={formData.postcode}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-border rounded-sm text-sm focus:outline-none focus:ring-2 focus:ring-amber/50 focus:border-amber transition-colors bg-background"
                    placeholder="S1 1AA"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-charcoal mb-1.5">
                  Preferred Service
                </label>
                <select 
                  name="service"
                  value={formData.service}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-border rounded-sm text-sm focus:outline-none focus:ring-2 focus:ring-amber/50 focus:border-amber transition-colors bg-background"
                >
                  <option value="Manual Lessons">Manual Lessons</option>
                  <option value="Automatic Lessons">Automatic Lessons</option>
                  <option value="Intensive Course">Intensive Course</option>
                  <option value="Advanced Training">Advanced Training</option>
                </select>
              </div>

              <Button 
                type="submit"
                size="lg" 
                disabled={isSubmitting}
                className="w-full bg-amber hover:bg-amber-dark text-charcoal font-display font-semibold uppercase tracking-wider text-sm h-12"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <Clock className="w-4 h-4 animate-spin" />
                    Processing...
                  </span>
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    Confirm Booking Request
                  </>
                )}
              </Button>
              <p className="text-[10px] text-center text-muted-foreground uppercase tracking-widest">
                By clicking confirm, you agree to our terms and conditions.
              </p>
            </form>
          </motion.div>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <AnimatePresence>
        {showConfirmDialog && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowConfirmDialog(false)}
              className="absolute inset-0 bg-charcoal/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white rounded-sm shadow-2xl w-full max-w-md overflow-hidden"
            >
              <div className="bg-charcoal p-6 text-white">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-full bg-amber/20 flex items-center justify-center">
                    <CalendarIcon className="w-5 h-5 text-amber" />
                  </div>
                  <h3 className="font-display text-xl font-bold uppercase tracking-wider">Confirm Booking</h3>
                </div>
                <p className="text-white/60 text-sm">Please review your lesson details below.</p>
              </div>

              <div className="p-6 space-y-6">
                <div className="space-y-4">
                  <div className="flex items-start gap-4 p-4 bg-slate-50 rounded-sm border border-border">
                    <div className="w-8 h-8 rounded-sm bg-amber/10 flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4 text-amber" />
                    </div>
                    <div>
                      <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mb-1">Date & Time</p>
                      <p className="text-charcoal font-display font-bold text-lg">
                        {selectedDate && format(selectedDate, 'EEEE, MMMM do')}
                      </p>
                      <p className="text-amber-dark font-bold">at {selectedTime}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3 bg-slate-50 rounded-sm border border-border">
                      <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mb-1">Service</p>
                      <p className="text-charcoal font-bold text-sm">{formData.service}</p>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-sm border border-border">
                      <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mb-1">Location</p>
                      <p className="text-charcoal font-bold text-sm">{formData.city}</p>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-sm border border-border">
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mb-1">Student</p>
                    <p className="text-charcoal font-bold text-sm">{formData.name}</p>
                    <p className="text-muted-foreground text-xs">{formData.email}</p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    className="flex-1 border-border hover:bg-slate-50 text-charcoal font-bold uppercase tracking-wider text-xs h-12"
                    onClick={() => setShowConfirmDialog(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    className="flex-1 bg-amber hover:bg-amber-dark text-charcoal font-bold uppercase tracking-wider text-xs h-12"
                    onClick={confirmBooking}
                    disabled={isSubmitting}
                  >
                    Confirm & Book
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
