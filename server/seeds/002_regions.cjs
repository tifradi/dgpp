const crypto = require('node:crypto')

// Tanzania's 31 regions with a representative set of districts/councils
// each. Compiled from memory, not an authoritative government source -
// treat as a starting point and correct/extend it via the Regions admin
// page (Registry -> Regions) rather than trusting it as exhaustive.
const REGIONS = [
  { name: 'Arusha', districts: ['Arusha City', 'Arusha', 'Karatu', 'Longido', 'Meru', 'Monduli', 'Ngorongoro'] },
  { name: 'Dar es Salaam', districts: ['Ilala', 'Kinondoni', 'Temeke', 'Ubungo', 'Kigamboni'] },
  { name: 'Dodoma', districts: ['Dodoma City', 'Bahi', 'Chamwino', 'Chemba', 'Kondoa', 'Kongwa', 'Mpwapwa'] },
  { name: 'Geita', districts: ['Geita', 'Bukombe', 'Chato', 'Mbogwe', "Nyang'hwale"] },
  { name: 'Iringa', districts: ['Iringa Urban', 'Iringa', 'Kilolo', 'Mafinga', 'Mufindi'] },
  { name: 'Kagera', districts: ['Bukoba Urban', 'Bukoba', 'Biharamulo', 'Karagwe', 'Kyerwa', 'Missenyi', 'Muleba', 'Ngara'] },
  { name: 'Katavi', districts: ['Mpanda Urban', 'Mpanda', 'Mlele', 'Nsimbo'] },
  { name: 'Kigoma', districts: ['Kigoma Urban', 'Kigoma', 'Buhigwe', 'Kakonko', 'Kasulu', 'Kibondo', 'Uvinza'] },
  { name: 'Kilimanjaro', districts: ['Moshi Urban', 'Moshi', 'Hai', 'Mwanga', 'Rombo', 'Same', 'Siha'] },
  { name: 'Lindi', districts: ['Lindi Urban', 'Lindi', 'Kilwa', 'Liwale', 'Nachingwea', 'Ruangwa'] },
  { name: 'Manyara', districts: ['Babati Urban', 'Babati', 'Hanang', 'Kiteto', 'Mbulu', 'Simanjiro'] },
  { name: 'Mara', districts: ['Musoma Urban', 'Musoma', 'Bunda', 'Butiama', 'Rorya', 'Serengeti', 'Tarime'] },
  { name: 'Mbeya', districts: ['Mbeya Urban', 'Mbeya', 'Busokelo', 'Chunya', 'Kyela', 'Rungwe'] },
  { name: 'Morogoro', districts: ['Morogoro Urban', 'Morogoro', 'Gairo', 'Kilombero', 'Kilosa', 'Mvomero', 'Ulanga'] },
  { name: 'Mtwara', districts: ['Mtwara Urban', 'Mtwara', 'Masasi', 'Nanyumbu', 'Newala', 'Tandahimba'] },
  { name: 'Mwanza', districts: ['Nyamagana', 'Ilemela', 'Kwimba', 'Magu', 'Misungwi', 'Sengerema', 'Ukerewe'] },
  { name: 'Njombe', districts: ['Njombe Urban', 'Njombe', 'Ludewa', 'Makambako', 'Makete', "Wanging'ombe"] },
  { name: 'Pwani', districts: ['Kibaha Urban', 'Kibaha', 'Bagamoyo', 'Kisarawe', 'Mafia', 'Mkuranga', 'Rufiji'] },
  { name: 'Rukwa', districts: ['Sumbawanga Urban', 'Sumbawanga', 'Kalambo', 'Nkasi'] },
  { name: 'Ruvuma', districts: ['Songea Urban', 'Songea', 'Mbinga', 'Namtumbo', 'Nyasa', 'Tunduru'] },
  { name: 'Shinyanga', districts: ['Shinyanga Urban', 'Shinyanga', 'Kahama', 'Kishapu', 'Msalala', 'Ushetu'] },
  { name: 'Simiyu', districts: ['Bariadi', 'Busega', 'Itilima', 'Maswa', 'Meatu'] },
  { name: 'Singida', districts: ['Singida Urban', 'Singida', 'Ikungi', 'Iramba', 'Manyoni', 'Mkalama'] },
  { name: 'Songwe', districts: ['Mbozi', 'Ileje', 'Momba', 'Songwe'] },
  { name: 'Tabora', districts: ['Tabora Urban', 'Igunga', 'Kaliua', 'Nzega', 'Sikonge', 'Urambo', 'Uyui'] },
  { name: 'Tanga', districts: ['Tanga City', 'Handeni', 'Kilindi', 'Korogwe', 'Lushoto', 'Mkinga', 'Muheza', 'Pangani'] },
  { name: 'Kaskazini Unguja', districts: ['Kaskazini A', 'Kaskazini B'] },
  { name: 'Kusini Unguja', districts: ['Kati', 'Kusini'] },
  { name: 'Mjini Magharibi', districts: ['Mjini', 'Magharibi A', 'Magharibi B'] },
  { name: 'Kaskazini Pemba', districts: ['Wete', 'Micheweni'] },
  { name: 'Kusini Pemba', districts: ['Chake Chake', 'Mkoani'] },
]

/**
 * Idempotent and additive-only: never deletes rows, so it's safe to run
 * alongside data migrations may already have created (e.g. regions
 * backfilled from pre-existing seller records).
 * @param { import("knex").Knex } knex
 */
exports.seed = async function seed(knex) {
  for (const region of REGIONS) {
    let regionRow = await knex('regions').where({ name: region.name }).first()
    if (!regionRow) {
      const regionId = crypto.randomUUID()
      await knex('regions').insert({ id: regionId, name: region.name })
      regionRow = { id: regionId }
    }

    for (const districtName of region.districts) {
      const existingDistrict = await knex('districts')
        .where({ region_id: regionRow.id, name: districtName })
        .first()
      if (!existingDistrict) {
        await knex('districts').insert({
          id: crypto.randomUUID(),
          region_id: regionRow.id,
          name: districtName,
        })
      }
    }
  }
}
