// The curve new launches use on this build's chain. launchpad/v3 refuses demo-v1 on
// gnoland-1 (curve.Validate, D26), so mainnet launches use mainnet-v1; Onyx keeps the
// symbolic demo-v1 curve that fills at 200 GNOT.
import { DEMO_V1, MAINNET_V1, realReserve, type CurveParams } from './curve'
import { IS_MAINNET } from './network'

export const curveFor = (mainnet: boolean): CurveParams => (mainnet ? MAINNET_V1 : DEMO_V1)
export const LAUNCH_CURVE: CurveParams = curveFor(IS_MAINNET)
/** Bonding fund (ugnot) at which a new launch graduates. */
export const LAUNCH_FULL_FUND = realReserve(LAUNCH_CURVE, LAUNCH_CURVE.soldOnCurve)
