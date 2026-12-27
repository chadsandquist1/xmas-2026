// Only finished, approved styles belong here. Photos are uploaded by publish-images.sh and are not in git.
// Raise this whenever a photo is replaced, so browsers fetch the new one.
export const photoVersion = 20;

export const styles = [
  {
    id: 'warm-midcentury',
    name: 'Warm mid-century',
    text: 'Cream brick runs floor to ceiling around a new gas fire, with walnut shelves on both sides and an olive sofa under the window.',
    palette: [['Cream brick', '#d8ccb0'], ['Walnut', '#6b4128'], ['Olive', '#6f7038'], ['Jute', '#b7a584'], ['Rust', '#a4532f']],
    shop: [
      ['Reese sofa', 'https://www.roomandboard.com/catalog/living/sofas-and-loveseats/reese-sofas'],
      ['Sanna chair', 'https://www.roomandboard.com/catalog/living/chairs/sanna-chair'],
      ['Rae end table', 'https://roomandboard.com/catalog/bedroom/emerson-storage-bed-in-walnut/rae-end-table'],
    ],
  },
  {
    id: 'navy-leather',
    name: 'Navy and leather',
    secondView: 'navy-leather-second',
    text: 'Navy tile frames the gas fire between white bookcases with cream cabinets. A sage sofa faces a tufted leather loveseat across a vintage-style rug.',
    palette: [['Warm white', '#e9e4d8'], ['Cognac leather', '#8a4f26'], ['Navy tile', '#2c3a52'], ['Sage', '#a3a48f'], ['Rust', '#b4572f']],
    shop: [
      ['Holmes leather loveseat', 'https://www.roomandboard.com/catalog/living/sofas-and-loveseats/holmes-leather-sofas'],
      ['Tamsa rug', 'https://www.roomandboard.com/catalog/rugs/patterned-rugs/tamsa-rug'],
      ['Rae end table', 'https://roomandboard.com/catalog/bedroom/emerson-storage-bed-in-walnut/rae-end-table'],
    ],
  },
  {
    id: 'calm-limestone',
    name: 'Calm limestone',
    text: 'Pale limestone rises to the ceiling between low oak cabinets, and the original brass and glass sconces stay. An oatmeal sofa faces two walnut-backed barrel chairs across a moss rug.',
    palette: [['Limestone', '#d9c8a4'], ['Oak', '#c59a66'], ['Moss', '#66714f'], ['Cream', '#e6d9c3'], ['Blush', '#c98f8c']],
    shop: [
      ['Amos swivel chair', 'https://www.roomandboard.com/catalog/living/chairs/amos-swivel-chair'],
      ['Tyne round coffee table', 'https://www.roomandboard.com/catalog/living/coffee-tables/tyne-round-coffee-tables'],
      ['Kayseri rug', 'https://www.roomandboard.com/catalog/rugs/patterned-rugs/kayseri-rugs'],
    ],
  },
  {
    id: 'soft-curves',
    name: 'Soft curves',
    text: 'Caramel tile rises over a gas fire between sand plaster walls and floating shelves. A mushroom taupe velvet sofa, a matching loveseat and two leather ottomans seat seven around a travertine table.',
    palette: [['Sand', '#c4aa86'], ['Caramel tile', '#ac865e'], ['Mushroom taupe', '#776e60'], ['Travertine', '#d8c8ae'], ['Rust', '#8f4a2a']],
    shop: [
      ['Reese sofa and loveseat', 'https://www.roomandboard.com/catalog/living/sofas-and-loveseats/reese-sofas'],
      ['Lind round leather ottoman', 'https://www.roomandboard.com/catalog/living/ottomans/lind-leather-ottomans'],
      ['Rae end table', 'https://roomandboard.com/catalog/bedroom/emerson-storage-bed-in-walnut/rae-end-table'],
    ],
  },
  {
    id: 'terracotta-oak',
    name: 'Terracotta and oak',
    text: 'Stacked terracotta tile and a thick oak mantel frame a gas fire, with oak shelves on white plaster walls. A linen sofa and two woven cane chairs seat five around a solid oak table.',
    palette: [['White plaster', '#dcd8cd'], ['Oak', '#bc9266'], ['Terracotta', '#9c5a41'], ['Linen', '#a8967c'], ['Ivory wool', '#e0d6c6']],
    shop: [
      ['Stevens sofa', 'https://www.roomandboard.com/catalog/living/sofas-and-loveseats/stevens-sofas'],
      ['Corbett coffee table', 'https://www.roomandboard.com/catalog/living/coffee-tables/corbett-coffee-tables'],
      ['Ericson wood-frame lounge chair', 'https://www.roomandboard.com/catalog/living/chairs/ericson-lounge-chair'],
    ],
  },
];
