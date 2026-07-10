import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Link } from 'wouter';
import { customFetch } from '@workspace/api-client-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Loader2, AlertCircle, CheckCircle2, XCircle, Clock, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const lookupSchema = z.object({
  applicationId: z.string().trim().min(1, 'Enter your application ID.'),
  phone: z.string().trim().min(1, 'Enter the phone number you applied with.'),
});

type LookupValues = z.infer<typeof lookupSchema>;
type ApplicationStatus = 'pending' | 'approved' | 'rejected';

export default function Status() {
  const [result, setResult] = useState<ApplicationStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<LookupValues>({
    resolver: zodResolver(lookupSchema),
    defaultValues: { applicationId: '', phone: '' },
  });

  const onSubmit = async (values: LookupValues) => {
    setError(null);
    setIsLoading(true);
    try {
      const data = await customFetch<{ status: ApplicationStatus }>(
        `/api/submissions/${encodeURIComponent(values.applicationId)}/status?phone=${encodeURIComponent(values.phone)}`,
        { method: 'GET', responseType: 'json' },
      );
      setResult(data.status);
    } catch (err: any) {
      if (err?.data?.error) {
        setError(err.data.error);
      } else if (!navigator.onLine) {
        setError('You appear to be offline. Please check your connection and try again.');
      } else {
        setError('Something went wrong. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-background flex items-center justify-center p-4 sm:p-8">
      <div className="max-w-md w-full">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 font-sans">
          <ArrowLeft className="w-4 h-4" />
          Back to form
        </Link>

        <div className="bg-card border border-border shadow-xl shadow-foreground/5 rounded-2xl overflow-hidden p-6 sm:p-10">
          <AnimatePresence mode="wait">
            {result === null ? (
              <motion.div key="lookup" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-foreground mb-2">Check your status</h1>
                <p className="text-muted-foreground text-sm mb-6 font-sans">
                  Enter your application ID and the phone number you applied with.
                </p>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="applicationId">Application ID</Label>
                    <Input
                      id="applicationId"
                      placeholder="e.g. 42"
                      {...form.register('applicationId')}
                      className={form.formState.errors.applicationId ? 'border-destructive focus-visible:ring-destructive' : ''}
                    />
                    {form.formState.errors.applicationId && (
                      <p className="text-sm text-destructive font-medium">{form.formState.errors.applicationId.message}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone Number</Label>
                    <Input
                      id="phone"
                      type="tel"
                      placeholder="(555) 123-4567"
                      {...form.register('phone')}
                      className={form.formState.errors.phone ? 'border-destructive focus-visible:ring-destructive' : ''}
                    />
                    {form.formState.errors.phone && (
                      <p className="text-sm text-destructive font-medium">{form.formState.errors.phone.message}</p>
                    )}
                  </div>

                  {error && (
                    <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
                      <p className="text-sm text-destructive font-medium">{error}</p>
                    </div>
                  )}

                  <Button type="submit" className="w-full h-12" disabled={isLoading}>
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        Checking...
                      </>
                    ) : (
                      'Check Status'
                    )}
                  </Button>
                </form>
              </motion.div>
            ) : result === 'approved' ? (
              <StatusResult
                key="approved"
                icon={<CheckCircle2 className="w-10 h-10 text-primary" />}
                title="Congratulations!"
                message="Your application has been approved. I'll be in touch shortly with the next steps."
                onReset={() => setResult(null)}
              />
            ) : result === 'rejected' ? (
              <StatusResult
                key="rejected"
                icon={<XCircle className="w-10 h-10 text-destructive" />}
                title="Application Unsuccessful"
                message="Unfortunately, your application wasn't approved this time. Thank you for your interest."
                onReset={() => setResult(null)}
              />
            ) : (
              <StatusResult
                key="pending"
                icon={<Clock className="w-10 h-10 text-muted-foreground" />}
                title="Still under review"
                message="Your application hasn't been reviewed yet. Check back again soon."
                onReset={() => setResult(null)}
              />
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function StatusResult({
  icon,
  title,
  message,
  onReset,
}: {
  icon: React.ReactNode;
  title: string;
  message: string;
  onReset: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col items-center text-center space-y-6"
    >
      <div className="w-20 h-20 bg-accent rounded-full flex items-center justify-center">{icon}</div>
      <h2 className="font-serif text-2xl sm:text-3xl font-bold text-foreground">{title}</h2>
      <p className="text-muted-foreground text-base max-w-[320px]">{message}</p>
      <Button variant="outline" onClick={onReset} className="border-border hover:bg-muted text-foreground">
        Check another application
      </Button>
    </motion.div>
  );
}
