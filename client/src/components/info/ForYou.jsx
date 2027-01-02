/** What a site's rating would probably be from you, until you score the title yourself (useForYou.js). */
const ForYou = ({ score }) => (score ? <small className="ip-you"><i>about </i><strong>{score.toFixed(1)}</strong> for you</small> : null)
export default ForYou
