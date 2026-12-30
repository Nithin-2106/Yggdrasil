import { REALM_META } from '../featureTheme'

/** A legend's own page, in the realm that has their work */
export const personHref = (list, id) => `${REALM_META[list.startsWith('English') ? 'screen' : 'drama'].path}?page=Person&id=${id}`
