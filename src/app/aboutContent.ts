interface Section {
  title: string
  paragraphs: string[]
  items?: string[]
  summary?: string
}

interface AboutContent {
  nav: string
  title: string
  tagline: string
  intro: string[]
  counts: { species: string, families: string, scope: string, loading: string, unavailable: string }
  story: Section
  mission: Section
  technology: Section
  principles: { title: string, description: string }[]
  education: Section
  available: string
  limitations: Section
  commitment: Section
  future: Section
  founder: Section & { roles: string, placeholder: string }
  acknowledgements: Section
  closing: string
}

export const aboutContent: Record<'en' | 'km', AboutContent> = {
  en: {
    nav: 'About Us',
    title: 'About BirdNet',
    tagline: "Discover Cambodia's birds. Learn about nature. Share the knowledge.",
    intro: [
      'BirdNet is an independent initiative dedicated to documenting, identifying and sharing knowledge about the birds of Cambodia.',
      'Our goal is to make bird identification and learning more accessible to everyone, from beginners discovering their first bird to experienced birdwatchers, photographers and nature enthusiasts.',
    ],
    counts: {
      species: 'Species', families: 'Families', scope: 'Includes recorded and potential species.',
      loading: 'Loading catalogue counts.', unavailable: 'Catalogue counts are currently unavailable.',
    },
    story: {
      title: 'Our Story',
      paragraphs: [
        'BirdNet began with a personal passion for bird photography, nature and software development.',
        "Through years of exploring Cambodia's forests, wetlands and natural landscapes, I discovered that photographing a bird is only the beginning of understanding it. Each encounter opens an opportunity to learn about its appearance, behaviour, habitat and relationship with the natural environment.",
        'Yet identifying birds is not always easy. Reliable information can be difficult to find, particularly for Cambodian users who are just beginning their birdwatching journey.',
        "As a software engineer and bird photographer, I wanted to bring these two interests together to create something meaningful for Cambodia's birding community.",
        'That is how BirdNet began.',
      ],
    },
    mission: {
      title: 'Our Mission',
      paragraphs: ['We believe that knowledge about nature should be accessible to everyone.', 'Our mission is to:'],
      items: [
        'Build a comprehensive digital reference for the birds of Cambodia.',
        'Make bird identification easier and more accessible.',
        'Provide educational resources in both Khmer and English.',
        'Encourage responsible birdwatching and wildlife photography.',
        "Support awareness of Cambodia's biodiversity and natural heritage.",
        'Create opportunities for birders to share their knowledge and experience.',
      ],
    },
    technology: {
      title: 'Technology Meets Nature',
      paragraphs: [
        'BirdNet combines modern artificial intelligence with traditional ornithological knowledge.',
        'Our identification research uses BioCLIP, a biological image recognition model, alongside our own experimental species knowledge and identification methods.',
        'Rather than relying entirely on AI-generated results, we explore how taxonomy, physical characteristics and regional species information can help improve identification.',
        'Our approach is designed around three principles:',
      ],
    },
    principles: [
      { title: 'Recognize.', description: 'Use artificial intelligence to identify likely species from a photograph.' },
      { title: 'Understand.', description: 'Explain the distinctive characteristics that help identify each species.' },
      { title: 'Learn.', description: 'Encourage users to observe, compare and develop their own identification skills.' },
    ],
    education: {
      title: 'More Than an Identification Tool',
      paragraphs: [
        'BirdNet is being developed as an educational platform, not simply an application that tells you the name of a bird.',
        'Our growing catalogue covers birds recorded in Cambodia and potential species of interest.',
        'The platform brings together:',
      ],
      items: [
        'Scientific, English and Khmer bird names.',
        'Species classification and taxonomy.',
        'Bird photographs and educational illustrations.',
        'Species descriptions and identification tips.',
        'Comparisons between similar species.',
        'AI-assisted photographic identification.',
      ],
      summary: 'We want every identification to become an opportunity to learn something about nature.',
    },
    available: 'Today you can browse the directory and get suggested matches for a bird photo. Descriptions and photos appear where available. We plan to add educational illustrations, identification tips and comparisons of similar species.',
    limitations: {
      title: 'Understanding the Limitations of AI',
      paragraphs: [
        'Even experienced birdwatchers cannot always identify a bird from a single photograph.',
        'Age, sex, seasonal plumage, lighting, viewing angles and geographical variation can all influence identification.',
        'BirdNet is intended to assist users, not replace human observation or professional ornithological knowledge.',
        'We encourage users to verify uncertain identifications using reliable references, additional observations and advice from experienced birders.',
      ],
    },
    commitment: {
      title: 'Our Commitment',
      paragraphs: [
        'BirdNet is an independently developed, non-commercial initiative with the intention of keeping its core bird identification and educational resources freely accessible.',
        'We respect wildlife, photographers, researchers, artists and the contributions of the wider birding community.',
        'We aim to clearly distinguish real photographs from AI-generated educational illustrations and acknowledge the sources that contribute to our knowledge.',
      ],
    },
    future: {
      title: 'Looking Ahead',
      paragraphs: [
        'BirdNet is a growing project.',
        'We hope to gradually expand our species information, photographic collection, identification capabilities and community participation.',
        "Through technology, education and collaboration, we hope to help more people discover Cambodia's remarkable bird diversity and develop a deeper appreciation for nature.",
      ],
    },
    founder: {
      title: 'About the Founder',
      roles: 'Software Engineer · Bird Photographer · Nature Enthusiast',
      placeholder: 'Founder photo unavailable.',
      paragraphs: [
        'BirdNet is a personal initiative that brings together my professional experience in software development and my passion for wildlife photography and birdwatching.',
        'My ambition is not to build an AI that replaces experienced birders, but to create a practical tool that helps people learn, discover and appreciate the birds around them.',
        'I believe technology is most meaningful when it helps us better understand the world we live in.',
      ],
    },
    acknowledgements: {
      title: 'Acknowledgements',
      paragraphs: [
        'BirdNet acknowledges the researchers behind BioCLIP, taxonomy authorities, ornithologists, photographers and birdwatching communities whose work makes biological knowledge more accessible.',
        "BirdNet is an independent project and is not affiliated with Cornell University's BirdNET project or the developers of BioCLIP.",
      ],
    },
    closing: 'The more we understand nature, the more reasons we have to protect it.',
  },
  km: {
    nav: 'អំពីយើង',
    title: 'អំពី BirdNet',
    tagline: 'ស្វែងយល់ពីសត្វស្លាបនៅកម្ពុជា។ រៀនពីធម្មជាតិ។ ចែករំលែកចំណេះដឹង។',
    intro: [
      'BirdNet ជាគម្រោងឯករាជ្យមួយដែលផ្តោតលើការចងក្រងឯកសារ ការកំណត់អត្តសញ្ញាណ និងការចែករំលែកចំណេះដឹងអំពីសត្វស្លាបនៅកម្ពុជា។',
      'គោលបំណងរបស់យើងគឺធ្វើឱ្យការសម្គាល់ និងការសិក្សាអំពីសត្វស្លាបកាន់តែងាយស្រួលសម្រាប់មនុស្សគ្រប់គ្នា ចាប់ពីអ្នកដែលទើបចាប់អារម្មណ៍នឹងសត្វស្លាប រហូតដល់អ្នកមើលសត្វស្លាបដែលមានបទពិសោធន៍ អ្នកថតរូប និងអ្នកស្រឡាញ់ធម្មជាតិ។',
    ],
    counts: {
      species: 'ប្រភេទ', families: 'អំបូរ', scope: 'រាប់បញ្ចូលទាំងប្រភេទដែលមានកំណត់ត្រា និងប្រភេទដែលអាចមានវត្តមាននៅកម្ពុជា។',
      loading: 'កំពុងផ្ទុកចំនួនពីបញ្ជីសត្វស្លាប។', unavailable: 'មិនអាចបង្ហាញចំនួនពីបញ្ជីសត្វស្លាបបាននៅពេលនេះទេ។',
    },
    story: {
      title: 'ដំណើររបស់យើង',
      paragraphs: [
        'BirdNet ចាប់ផ្តើមពីចំណង់ចំណូលចិត្តផ្ទាល់ខ្លួនចំពោះការថតរូបសត្វស្លាប ធម្មជាតិ និងការអភិវឌ្ឍកម្មវិធី។',
        'ក្នុងរយៈពេលជាច្រើនឆ្នាំដែលខ្ញុំបានចូលទៅស្វែងយល់ពីព្រៃឈើ តំបន់ដីសើម និងតំបន់ធម្មជាតិនានានៅកម្ពុជា ខ្ញុំបានដឹងថា ការថតរូបសត្វស្លាបគ្រាន់តែជាចំណុចចាប់ផ្តើមនៃការស្វែងយល់ពីវាប៉ុណ្ណោះ។ រាល់ពេលដែលខ្ញុំបានជួបសត្វស្លាប ខ្ញុំមានឱកាសរៀនពីរូបរាង ឥរិយាបថ ទីជម្រក និងទំនាក់ទំនងរបស់វាជាមួយបរិស្ថានធម្មជាតិ។',
        'ប៉ុន្តែការសម្គាល់ប្រភេទសត្វស្លាបមិនតែងតែងាយស្រួលទេ។ ព័ត៌មានដែលអាចទុកចិត្តបានពេលខ្លះពិបាករក ជាពិសេសសម្រាប់អ្នកនៅកម្ពុជាដែលទើបចាប់ផ្តើមមើលសត្វស្លាប។',
        'ក្នុងនាមជាវិស្វករផ្នែកកម្មវិធី និងជាអ្នកថតរូបសត្វស្លាប ខ្ញុំចង់យកចំណេះជំនាញនិងចំណង់ចំណូលចិត្តទាំងពីរនេះមកបញ្ចូលគ្នា ដើម្បីធ្វើអ្វីមួយដែលមានប្រយោជន៍សម្រាប់សហគមន៍អ្នកមើលសត្វស្លាបនៅកម្ពុជា។',
        'នេះជាដើមកំណើតរបស់ BirdNet។',
      ],
    },
    mission: {
      title: 'បេសកកម្មរបស់យើង',
      paragraphs: ['យើងជឿថា មនុស្សគ្រប់គ្នាគួរមានឱកាសស្វែងយល់អំពីធម្មជាតិ។', 'បេសកកម្មរបស់យើងរួមមាន៖'],
      items: [
        'បង្កើតឯកសារយោងឌីជីថលដ៏ទូលំទូលាយអំពីសត្វស្លាបនៅកម្ពុជា។',
        'ធ្វើឱ្យការសម្គាល់ប្រភេទសត្វស្លាបកាន់តែងាយស្រួលសម្រាប់មនុស្សគ្រប់គ្នា។',
        'ផ្តល់ធនធានសម្រាប់សិក្សាជាភាសាខ្មែរ និងភាសាអង់គ្លេស។',
        'លើកទឹកចិត្តឱ្យមើលសត្វស្លាប និងថតរូបសត្វព្រៃដោយមានទំនួលខុសត្រូវ។',
        'លើកកម្ពស់ការយល់ដឹងអំពីជីវចម្រុះ និងបេតិកភណ្ឌធម្មជាតិរបស់កម្ពុជា។',
        'បង្កើតឱកាសឱ្យអ្នកមើលសត្វស្លាបចែករំលែកចំណេះដឹង និងបទពិសោធន៍។',
      ],
    },
    technology: {
      title: 'បច្ចេកវិទ្យា និងធម្មជាតិ',
      paragraphs: [
        'BirdNet រួមបញ្ចូលបញ្ញាសិប្បនិម្មិតទំនើបជាមួយចំណេះដឹងដែលបានប្រមូលផ្តុំក្នុងវិទ្យាសាស្ត្រសត្វស្លាប។',
        'ក្នុងការស្រាវជ្រាវអំពីការសម្គាល់ប្រភេទសត្វស្លាប យើងប្រើ BioCLIP ដែលជាគំរូសម្រាប់សម្គាល់រូបភាពនៃភាវៈរស់ រួមជាមួយទិន្នន័យចំណេះដឹងតាមប្រភេទ និងវិធីសម្គាល់ដែលយើងកំពុងសាកល្បង។',
        'យើងមិនពឹងទាំងស្រុងលើលទ្ធផលពីបញ្ញាសិប្បនិម្មិតទេ។ យើងសិក្សាថាតើការចាត់ថ្នាក់ លក្ខណៈរូបរាង និងព័ត៌មានអំពីប្រភេទសត្វស្លាបនៅតាមតំបន់ អាចជួយកែលម្អការសម្គាល់បានយ៉ាងដូចម្តេច។',
        'វិធីសាស្ត្ររបស់យើងផ្អែកលើគោលការណ៍បី៖',
      ],
    },
    principles: [
      { title: 'សម្គាល់។', description: 'ប្រើបញ្ញាសិប្បនិម្មិតដើម្បីស្នើប្រភេទសត្វស្លាបដែលអាចត្រូវនឹងរូបថត។' },
      { title: 'យល់។', description: 'ពន្យល់ពីលក្ខណៈពិសេសដែលជួយសម្គាល់សត្វស្លាបនីមួយៗ។' },
      { title: 'រៀន។', description: 'លើកទឹកចិត្តឱ្យអ្នកប្រើសង្កេត ប្រៀបធៀប និងអភិវឌ្ឍជំនាញសម្គាល់ដោយខ្លួនឯង។' },
    ],
    education: {
      title: 'លើសពីឧបករណ៍សម្គាល់សត្វស្លាប',
      paragraphs: [
        'BirdNet កំពុងត្រូវបានអភិវឌ្ឍជាវេទិកាសម្រាប់សិក្សា ដែលផ្តល់ចំណេះដឹងលើសពីការប្រាប់ឈ្មោះសត្វស្លាប។',
        'បញ្ជីសត្វស្លាបដែលយើងកំពុងពង្រីក រួមមានប្រភេទដែលមានកំណត់ត្រានៅកម្ពុជា និងប្រភេទគួរឱ្យចាប់អារម្មណ៍ដែលអាចមានវត្តមាននៅកម្ពុជា។',
        'វេទិកានេះប្រមូលផ្តុំ៖',
      ],
      items: [
        'ឈ្មោះសត្វស្លាបជាភាសាខ្មែរ អង់គ្លេស និងឈ្មោះវិទ្យាសាស្ត្រ។',
        'ការចាត់ថ្នាក់ប្រភេទ និងវគ្គីករណ៍។',
        'រូបថតសត្វស្លាប និងរូបគំនូរសម្រាប់ការសិក្សា។',
        'សេចក្តីពិពណ៌នាអំពីប្រភេទ និងគន្លឹះសម្គាល់។',
        'ការប្រៀបធៀបរវាងប្រភេទដែលមានរូបរាងស្រដៀងគ្នា។',
        'ការសម្គាល់សត្វស្លាបពីរូបថតដោយមានជំនួយពីបញ្ញាសិប្បនិម្មិត។',
      ],
      summary: 'យើងចង់ឱ្យរាល់ការសម្គាល់សត្វស្លាបក្លាយជាឱកាសមួយសម្រាប់រៀនអំពីធម្មជាតិ។',
    },
    available: 'បច្ចុប្បន្ន អ្នកអាចរកមើលប្រភេទសត្វស្លាបក្នុងបញ្ជី និងសម្គាល់សត្វស្លាបតាមរូបថត។ សេចក្តីពិពណ៌នា និងរូបថតមានតាមប្រភេទនីមួយៗ។ យើងមានគម្រោងបន្ថែមរូបគំនូរសម្រាប់ការសិក្សា គន្លឹះសម្គាល់ និងការប្រៀបធៀបប្រភេទជាបន្តបន្ទាប់។',
    limitations: {
      title: 'ស្វែងយល់ពីដែនកំណត់របស់បញ្ញាសិប្បនិម្មិត',
      paragraphs: [
        'សូម្បីតែអ្នកមើលសត្វស្លាបដែលមានបទពិសោធន៍ ក៏មិនតែងតែអាចសម្គាល់ប្រភេទសត្វស្លាបពីរូបថតតែមួយសន្លឹកបានដែរ។',
        'អាយុ ភេទ សម្បុររោមតាមរដូវ ពន្លឺ មុំមើល និងភាពខុសគ្នាតាមតំបន់ភូមិសាស្ត្រ សុទ្ធតែអាចប៉ះពាល់ដល់ការសម្គាល់។',
        'BirdNet មានគោលបំណងជួយអ្នកប្រើប្រាស់ ដោយការសង្កេតផ្ទាល់ និងចំណេះដឹងរបស់អ្នកជំនាញផ្នែកសត្វស្លាបនៅតែមានសារៈសំខាន់។',
        'យើងលើកទឹកចិត្តឱ្យអ្នកផ្ទៀងផ្ទាត់លទ្ធផលដែលមិនច្បាស់ ដោយប្រើឯកសារយោងដែលអាចទុកចិត្តបាន ការសង្កេតបន្ថែម និងយោបល់ពីអ្នកមើលសត្វស្លាបដែលមានបទពិសោធន៍។',
      ],
    },
    commitment: {
      title: 'ការប្តេជ្ញាចិត្តរបស់យើង',
      paragraphs: [
        'BirdNet ជាគម្រោងមិនរកប្រាក់ចំណេញដែលត្រូវបានអភិវឌ្ឍដោយឯករាជ្យ។ យើងមានបំណងរក្សាមុខងារសំខាន់ៗសម្រាប់សម្គាល់សត្វស្លាប និងធនធានសម្រាប់ការសិក្សា ឱ្យមនុស្សគ្រប់គ្នាប្រើបានដោយឥតគិតថ្លៃ។',
        'យើងគោរពសត្វព្រៃ អ្នកថតរូប អ្នកស្រាវជ្រាវ វិចិត្រករ និងការរួមចំណែករបស់សហគមន៍អ្នកមើលសត្វស្លាប។',
        'យើងមានបំណងបញ្ជាក់ឱ្យច្បាស់ថារូបណាជារូបថតពិត និងរូបណាជារូបគំនូរសម្រាប់ការសិក្សាដែលបង្កើតដោយបញ្ញាសិប្បនិម្មិត ព្រមទាំងទទួលស្គាល់ប្រភពដែលបានរួមចំណែកដល់ចំណេះដឹងរបស់យើង។',
      ],
    },
    future: {
      title: 'ទិសដៅទៅមុខ',
      paragraphs: [
        'BirdNet ជាគម្រោងដែលកំពុងរីកចម្រើន។',
        'យើងសង្ឃឹមថានឹងពង្រីកព័ត៌មានអំពីប្រភេទ បណ្តុំរូបថត សមត្ថភាពសម្គាល់ និងការចូលរួមរបស់សហគមន៍ជាបន្តបន្ទាប់។',
        'តាមរយៈបច្ចេកវិទ្យា ការអប់រំ និងកិច្ចសហការ យើងសង្ឃឹមថានឹងជួយមនុស្សកាន់តែច្រើនឱ្យស្គាល់ភាពចម្រុះដ៏គួរឱ្យចាប់អារម្មណ៍នៃសត្វស្លាបនៅកម្ពុជា និងឱ្យកាន់តែស្រឡាញ់ធម្មជាតិ។',
      ],
    },
    founder: {
      title: 'អំពីស្ថាបនិក',
      roles: 'វិស្វករផ្នែកកម្មវិធី · អ្នកថតរូបសត្វស្លាប · អ្នកស្រឡាញ់ធម្មជាតិ',
      placeholder: 'មិនទាន់មានរូបថតស្ថាបនិក។',
      paragraphs: [
        'BirdNet ជាគម្រោងផ្ទាល់ខ្លួនដែលខ្ញុំបានបង្កើតឡើង ដោយយកបទពិសោធន៍ការងារផ្នែកអភិវឌ្ឍកម្មវិធី មករួមបញ្ចូលជាមួយចំណង់ចំណូលចិត្តថតរូបសត្វព្រៃ និងមើលសត្វស្លាប។',
        'ខ្ញុំមិនមានបំណងបង្កើតបញ្ញាសិប្បនិម្មិតដើម្បីជំនួសអ្នកមើលសត្វស្លាបដែលមានបទពិសោធន៍ទេ។ ខ្ញុំចង់បង្កើតឧបករណ៍ដែលអាចប្រើបានជាក់ស្តែង ដើម្បីជួយមនុស្សឱ្យស្វែងយល់ ស្គាល់ និងឱ្យតម្លៃសត្វស្លាបនៅជុំវិញខ្លួន។',
        'ខ្ញុំជឿថា បច្ចេកវិទ្យាមានន័យបំផុតនៅពេលដែលវាជួយឱ្យយើងយល់កាន់តែច្បាស់អំពីពិភពលោកដែលយើងរស់នៅ។',
      ],
    },
    acknowledgements: {
      title: 'ការថ្លែងអំណរគុណ',
      paragraphs: [
        'BirdNet សូមថ្លែងអំណរគុណដល់អ្នកស្រាវជ្រាវដែលបានបង្កើត BioCLIP ស្ថាប័នទទួលបន្ទុកការចាត់ថ្នាក់ អ្នកជំនាញផ្នែកសត្វស្លាប អ្នកថតរូប និងសហគមន៍អ្នកមើលសត្វស្លាប ដែលការងាររបស់ពួកគេធ្វើឱ្យចំណេះដឹងអំពីភាវៈរស់កាន់តែងាយស្រួលសម្រាប់មនុស្សគ្រប់គ្នា។',
        'BirdNet ជាគម្រោងឯករាជ្យ ហើយមិនមានទំនាក់ទំនងជាផ្លូវការជាមួយគម្រោង BirdNET របស់សាកលវិទ្យាល័យ Cornell ឬក្រុមអ្នកបង្កើត BioCLIP ឡើយ។',
      ],
    },
    closing: 'កាលណាយើងយល់កាន់តែច្បាស់ពីធម្មជាតិ យើងកាន់តែមានហេតុផលក្នុងការការពារវា។',
  },
}
