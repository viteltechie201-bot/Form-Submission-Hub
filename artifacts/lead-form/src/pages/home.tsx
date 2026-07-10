import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useCreateSubmission } from '@workspace/api-client-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'wouter';

const formSchema = z.object({
  fullName: z.string().trim().min(1, 'Please enter your full name.'),
  phone: z.string().trim().min(1, 'Please enter a valid phone number.'),
  email: z.string().trim().email('Please enter a valid email address.').or(z.literal('')),
});

type FormValues = z.infer<typeof formSchema>;

export default function Home() {
  const [isSuccess, setIsSuccess] = useState(false);
  const [submittedId, setSubmittedId] = useState<number | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      fullName: '',
      phone: '',
      email: '',
    },
  });

  const createSubmission = useCreateSubmission();

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    try {
      const submission = await createSubmission.mutateAsync({
        data: {
          fullName: values.fullName,
          phone: values.phone,
          email: values.email || null,
        },
      });
      setSubmittedId(submission.id);
      setIsSuccess(true);
    } catch (error: any) {
      if (error?.data?.error) {
        setSubmitError(error.data.error);
      } else if (!navigator.onLine) {
        setSubmitError("You appear to be offline. Please check your connection and try again.");
      } else {
        setSubmitError("Something went wrong. Please try again or call us directly.");
      }
    }
  };

  const isSubmitting = form.formState.isSubmitting || createSubmission.isPending;

  return (
    <div className="min-h-[100dvh] w-full bg-background flex items-center justify-center p-4 sm:p-8 lg:p-12 relative overflow-hidden">
      {/* Decorative background element */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute -top-[10%] -left-[10%] w-[50%] h-[50%] rounded-full bg-accent/30 blur-[120px]" />
        <div className="absolute top-[60%] -right-[10%] w-[40%] h-[60%] rounded-full bg-primary/5 blur-[100px]" />
      </div>

      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-24 relative z-10">
        <div className="flex flex-col justify-center space-y-8">
          <div>
            <h1 className="font-serif text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-foreground leading-[1.1]">
              Let's build <br className="hidden sm:block" />
              <span className="text-primary italic">something great.</span>
            </h1>
            <p className="mt-6 text-lg sm:text-xl text-muted-foreground max-w-md leading-relaxed font-sans">
              Leave your details below and I'll personally call you back today. No automated emails, no runaround. Just a real conversation about how we can help.
            </p>
          </div>
          
          <div className="hidden lg:flex items-center space-x-4">
            <div className="w-12 h-12 rounded-full bg-accent flex items-center justify-center text-primary font-serif text-xl font-bold italic">
              Me
            </div>
            <div className="text-sm">
              <p className="font-semibold text-foreground">Direct Access</p>
              <p className="text-muted-foreground">Straight to the owner's phone.</p>
            </div>
          </div>
        </div>

        <div className="bg-card border border-border shadow-xl shadow-foreground/5 rounded-2xl overflow-hidden relative min-h-[480px]">
          <AnimatePresence mode="wait">
            {!isSuccess ? (
              <motion.div 
                key="form"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.3 }}
                className="p-6 sm:p-10 h-full flex flex-col"
              >
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 flex-grow flex flex-col justify-center">
                  
                  <div className="space-y-2">
                    <Label htmlFor="fullName">Full Name</Label>
                    <Input 
                      id="fullName" 
                      placeholder="Jane Doe" 
                      {...form.register('fullName')}
                      className={form.formState.errors.fullName ? "border-destructive focus-visible:ring-destructive" : ""}
                    />
                    {form.formState.errors.fullName && (
                      <p className="text-sm text-destructive font-medium">{form.formState.errors.fullName.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone Number</Label>
                    <Input 
                      id="phone" 
                      type="tel" 
                      placeholder="(555) 123-4567" 
                      {...form.register('phone')}
                      className={form.formState.errors.phone ? "border-destructive focus-visible:ring-destructive" : ""}
                    />
                    {form.formState.errors.phone && (
                      <p className="text-sm text-destructive font-medium">{form.formState.errors.phone.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email">Email Address <span className="text-muted-foreground font-normal">(optional)</span></Label>
                    <Input 
                      id="email" 
                      type="email" 
                      placeholder="jane@example.com" 
                      {...form.register('email')}
                      className={form.formState.errors.email ? "border-destructive focus-visible:ring-destructive" : ""}
                    />
                    {form.formState.errors.email && (
                      <p className="text-sm text-destructive font-medium">{form.formState.errors.email.message}</p>
                    )}
                  </div>

                  {submitError && (
                    <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
                      <p className="text-sm text-destructive font-medium">{submitError}</p>
                    </div>
                  )}

                  <Button 
                    type="submit" 
                    className="w-full h-14 text-lg mt-4 shadow-lg shadow-primary/25"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      "Call Me Back"
                    )}
                  </Button>
                  
                  <p className="text-center text-xs text-muted-foreground mt-4">
                    Your information is secure and will never be shared.
                  </p>
                </form>
              </motion.div>
            ) : (
              <motion.div
                key="success"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, delay: 0.1 }}
                className="p-6 sm:p-10 h-full flex flex-col items-center justify-center text-center space-y-6"
              >
                <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-2">
                  <CheckCircle2 className="w-10 h-10 text-primary" />
                </div>
                <h2 className="font-serif text-3xl font-bold text-foreground">Message Received</h2>
                <p className="text-muted-foreground text-lg max-w-[280px]">
                  I've got your details right here. Keep your phone close—I'll be calling you shortly.
                </p>
                {submittedId != null && (
                  <p className="text-sm text-muted-foreground">
                    Your application ID is <span className="font-semibold text-foreground">{submittedId}</span>. Save it to check your status later.
                  </p>
                )}
                <div className="flex flex-col sm:flex-row gap-3 mt-8">
                  <Button 
                    variant="outline" 
                    className="border-border hover:bg-muted text-foreground"
                    onClick={() => {
                      setIsSuccess(false);
                      form.reset();
                    }}
                  >
                    Submit another inquiry
                  </Button>
                  <Link href="/status">
                    <Button variant="ghost" className="text-foreground">
                      Check my status
                    </Button>
                  </Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
