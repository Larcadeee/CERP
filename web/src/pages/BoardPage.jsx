import IncidentDetail from '../components/IncidentDetail'
import IncidentQueue from '../components/IncidentQueue'
import MapPanel from '../components/MapPanel'
import { useDispatch } from '../lib/dispatch'

export default function BoardPage() {
  const { selectedIncident } = useDispatch()

  return (
    <div className="h-full overflow-y-auto xl:grid xl:h-full xl:grid-cols-[21rem_minmax(0,1fr)_25rem] xl:overflow-hidden">
      <div className="order-2 xl:order-1 xl:h-full xl:min-h-0">
        <IncidentQueue />
      </div>

      <div className="order-1 h-[32vh] min-h-[200px] xl:order-2 xl:h-full xl:min-h-0">
        <MapPanel />
      </div>

      <div className="order-3 min-h-0 xl:h-full xl:overflow-hidden xl:border-l xl:border-line">
        <IncidentDetail incident={selectedIncident} />
      </div>
    </div>
  )
}
