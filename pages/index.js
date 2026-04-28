import { useEffect } from 'react';
import { useRouter } from 'next/router';

export default function Home() {
  const router = useRouter();
  useEffect(() => { router.replace('/dashboard'); }, [router]);
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh', background:'#0b0f14', color:'#4a6070', fontFamily:'monospace' }}>
      Redirecting to dashboard...
    </div>
  );
}
