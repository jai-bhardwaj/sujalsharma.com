import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import Background from '@/components/bg/Background'
import Spread from '@/components/notebook/Spread'
import Cover from '@/components/notebook/sections/Cover'
import OrderBookFig from '@/components/notebook/sections/OrderBookFig'
import SourcedFig from '@/components/notebook/sections/SourcedFig'
import K8SecretFig from '@/components/notebook/sections/K8SecretFig'
import DriftscanFig from '@/components/notebook/sections/DriftscanFig'
import EvalgateFig from '@/components/notebook/sections/EvalgateFig'
import RestoreProofFig from '@/components/notebook/sections/RestoreProofFig'
import NowMargin from '@/components/notebook/sections/NowMargin'
import Contact from '@/components/notebook/sections/Contact'

export default function Home() {
  return (
    <>
      {/* Ambient layers: warm-brown shader wash + cursor ink trail.
          Replaces the older DotGrid + NotebookLife pair. */}
      <Background />
      <Header />
      <Spread>
        <Cover />
        <OrderBookFig />
        <SourcedFig />
        <K8SecretFig />
        <DriftscanFig />
        <EvalgateFig />
        <RestoreProofFig />
        <NowMargin />
        <Contact />
      </Spread>
      <Footer />
    </>
  )
}
