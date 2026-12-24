import type { ReviewSourceItem } from '../game/review';

/**
 * 100 additional visual challenges: 50 attributable Commons photographs and 50
 * fully synthetic SID-Set images. SID-Set manipulated examples (label 2) are
 * intentionally excluded; only label 1 is accepted by the image proxy.
 * Commons source pages are retained per asset for attribution and post-answer reveal.
 */
const COMMONS_REAL = [
  [
    "commons-12373840",
    "https://upload.wikimedia.org/wikipedia/commons/f/fb/Antillean_crested_hummingbird.jpg",
    "https://commons.wikimedia.org/wiki/File:Antillean_crested_hummingbird.jpg",
    "Charles J. Sharp",
    "CC BY 3.0",
    "Hummingbird feeding"
  ],
  [
    "commons-12374131",
    "https://upload.wikimedia.org/wikipedia/commons/a/a4/Lesser_Antillean_flycatcher.jpg",
    "https://commons.wikimedia.org/wiki/File:Lesser_Antillean_flycatcher.jpg",
    "Charles J. Sharp",
    "CC BY 3.0",
    "Flycatcher in habitat"
  ],
  [
    "commons-12374160",
    "https://upload.wikimedia.org/wikipedia/commons/4/46/Purple-throated_carib_hummingbird_feeding.jpg",
    "https://commons.wikimedia.org/wiki/File:Purple-throated_carib_hummingbird_feeding.jpg",
    "Charles J. Sharp",
    "CC BY 3.0",
    "Hummingbird feeding"
  ],
  [
    "commons-24870539",
    "https://upload.wikimedia.org/wikipedia/commons/8/83/Macro_butterfly_photography.jpg",
    "https://commons.wikimedia.org/wiki/File:Macro_butterfly_photography.jpg",
    "MacLachlan Andrew, U.S. Fish and Wildlife Service",
    "Public domain",
    "Butterfly macro"
  ],
  [
    "commons-31370713",
    "https://upload.wikimedia.org/wikipedia/commons/7/78/Peddling._Vendor_of_Carrots_and_Other_Vegetables_WDL10743.png",
    "https://commons.wikimedia.org/wiki/File:Peddling._Vendor_of_Carrots_and_Other_Vegetables_WDL10743.png",
    "Kun, Aleksandr L., 1840-1888",
    "Public domain",
    "Historical vegetable vendor"
  ],
  [
    "commons-31372505",
    "https://upload.wikimedia.org/wikipedia/commons/9/9f/Samarkand_Bazaar_and_Its_Types_of_Vendors._Salt_Vendor_WDL10870.png",
    "https://commons.wikimedia.org/wiki/File:Samarkand_Bazaar_and_Its_Types_of_Vendors._Salt_Vendor_WDL10870.png",
    "Kun, Aleksandr L., 1840-1888",
    "Public domain",
    "Historical salt vendor"
  ],
  [
    "commons-31373039",
    "https://upload.wikimedia.org/wikipedia/commons/0/0d/Syr_Darya_Oblast._City_of_Dzhizak_and_the_Types_of_People_Seen_at_the_Market._Pastry_Vendor_WDL10918.png",
    "https://commons.wikimedia.org/wiki/File:Syr_Darya_Oblast._City_of_Dzhizak_and_the_Types_of_People_Seen_at_the_Market._Pastry_Vendor_WDL10918.png",
    "Kun, Aleksandr L., 1840-1888",
    "Public domain",
    "Historical pastry vendor"
  ],
  [
    "commons-41536325",
    "https://upload.wikimedia.org/wikipedia/commons/6/6a/FolksDancing1.MonumentStage.38thCPF.WDC.9June2013_%289045841850%29.jpg",
    "https://commons.wikimedia.org/wiki/File:FolksDancing1.MonumentStage.38thCPF.WDC.9June2013_(9045841850).jpg",
    "Elvert Barnes",
    "CC BY-SA 2.0",
    "Festival crowd"
  ],
  [
    "commons-60454500",
    "https://upload.wikimedia.org/wikipedia/commons/c/c3/Hatfield_Heath_Festival_2017_-_people_by_the_arena.jpg",
    "https://commons.wikimedia.org/wiki/File:Hatfield_Heath_Festival_2017_-_people_by_the_arena.jpg",
    "Acabashi",
    "CC BY-SA 4.0",
    "Festival spectators"
  ],
  [
    "commons-62885697",
    "https://upload.wikimedia.org/wikipedia/commons/2/2b/Asian_Openbill_Storks_have_found_a_safe_haven_in_%E2%80%9CKoraput%E2%80%9D_of_God_won_place.jpg",
    "https://commons.wikimedia.org/wiki/File:Asian_Openbill_Storks_have_found_a_safe_haven_in_%E2%80%9CKoraput%E2%80%9D_of_God_won_place.jpg",
    "Shiv's fotografia",
    "CC BY-SA 4.0",
    "Asian openbill storks"
  ],
  [
    "commons-70019165",
    "https://upload.wikimedia.org/wikipedia/commons/f/fe/Loxura_atymnus-Kadavoor-2018-06-18-001.jpg",
    "https://commons.wikimedia.org/wiki/File:Loxura_atymnus-Kadavoor-2018-06-18-001.jpg",
    "Jeevan Jose, Kerala, India",
    "CC BY-SA 4.0",
    "Butterfly in habitat"
  ],
  [
    "commons-92721011",
    "https://upload.wikimedia.org/wikipedia/commons/2/21/Three%27s_a_crowd_-_Flickr_-_Street_matt.jpg",
    "https://commons.wikimedia.org/wiki/File:Three%27s_a_crowd_-_Flickr_-_Street_matt.jpg",
    "Matthew G from London, England",
    "CC BY 2.0",
    "Street photography"
  ],
  [
    "commons-122114451",
    "https://upload.wikimedia.org/wikipedia/commons/3/3b/Christmas_Market%2C_Church_Street%2C_2015_%282015-11-25_17.43.34_by_Bob_Edwards_-_22681741914%29.jpg",
    "https://commons.wikimedia.org/wiki/File:Christmas_Market,_Church_Street,_2015_(2015-11-25_17.43.34_by_Bob_Edwards_-_22681741914).jpg",
    "Bob Edwards",
    "CC BY 2.0",
    "Christmas market"
  ],
  [
    "commons-135505485",
    "https://upload.wikimedia.org/wikipedia/commons/b/b2/Rare_whitish_Spotted_Owlet_has_found_a_sacred_place_in_India.jpg",
    "https://commons.wikimedia.org/wiki/File:Rare_whitish_Spotted_Owlet_has_found_a_sacred_place_in_India.jpg",
    "Shiv's fotografia",
    "CC BY-SA 4.0",
    "Spotted owlet"
  ],
  [
    "commons-145109243",
    "https://upload.wikimedia.org/wikipedia/commons/3/34/The_Mouthparts_of_a_Fly.jpg",
    "https://commons.wikimedia.org/wiki/File:The_Mouthparts_of_a_Fly.jpg",
    "Axislit",
    "CC BY 4.0",
    "Fly mouthparts macro"
  ],
  [
    "commons-195215161",
    "https://upload.wikimedia.org/wikipedia/commons/9/94/%28Street_market_vendor_in_Singapore%29_-_DPLA_-_ec60eb69859c355c99a98c13439ff964.jpg",
    "https://commons.wikimedia.org/wiki/File:(Street_market_vendor_in_Singapore)_-_DPLA_-_ec60eb69859c355c99a98c13439ff964.jpg",
    "Carlquist, Sherwin John, 1930-2021",
    "CC BY 4.0",
    "Singapore street vendor"
  ],
  [
    "commons-196268257",
    "https://upload.wikimedia.org/wikipedia/commons/7/79/Streets_of_Seoul_-_Flickr_-_Sergiy_Galyonkin.jpg",
    "https://commons.wikimedia.org/wiki/File:Streets_of_Seoul_-_Flickr_-_Sergiy_Galyonkin.jpg",
    "Sergiy Galyonkin from Raleigh, USA",
    "CC BY-SA 4.0",
    "Seoul streets"
  ],
  [
    "commons-196421558",
    "https://upload.wikimedia.org/wikipedia/commons/6/69/Italijanska_stenica_u_svom_stani%C5%A1tu_na_Ma%C4%8Dkovom_kamenu_16.jpg",
    "https://commons.wikimedia.org/wiki/File:Italijanska_stenica_u_svom_stani%C5%A1tu_na_Ma%C4%8Dkovom_kamenu_16.jpg",
    "Ljiljana Krupanj",
    "CC BY 4.0",
    "Insect in natural habitat"
  ],
  [
    "commons-196421574",
    "https://upload.wikimedia.org/wikipedia/commons/4/46/Mlada_bela_gljiva_na_%C5%A1umskom_tlu_u_svom_stani%C5%A1tu_na_Ma%C4%8Dkovom_kamenu.jpg",
    "https://commons.wikimedia.org/wiki/File:Mlada_bela_gljiva_na_%C5%A1umskom_tlu_u_svom_stani%C5%A1tu_na_Ma%C4%8Dkovom_kamenu.jpg",
    "Ljiljana Krupanj",
    "CC BY 4.0",
    "Mushroom forest floor"
  ],
  [
    "commons-198069603",
    "https://upload.wikimedia.org/wikipedia/commons/6/68/Imperial_Palace_in_monochrome_-_Flickr_-_Sergiy_Galyonkin.jpg",
    "https://commons.wikimedia.org/wiki/File:Imperial_Palace_in_monochrome_-_Flickr_-_Sergiy_Galyonkin.jpg",
    "Sergiy Galyonkin from Raleigh, USA",
    "CC BY-SA 4.0",
    "Imperial Palace monochrome"
  ],
  [
    "commons-43804897",
    "https://upload.wikimedia.org/wikipedia/commons/c/c4/D%C3%BClmen%2C_Alte_Brennerei_L%C3%B6hning_--_2015_--_8609-13.jpg",
    "https://commons.wikimedia.org/wiki/File:D%C3%BClmen,_Alte_Brennerei_L%C3%B6hning_--_2015_--_8609-13.jpg",
    "Dietmar Rabich",
    "CC BY-SA 4.0",
    "Old distillery interior"
  ],
  [
    "commons-59042563",
    "https://upload.wikimedia.org/wikipedia/commons/2/24/Heiligengrabe%2C_Kloster_Stift_zum_Heiligengrabe%2C_Abtei%2C_Dachgeschoss_--_2017_--_9918-24_%28bw%29.jpg",
    "https://commons.wikimedia.org/wiki/File:Heiligengrabe,_Kloster_Stift_zum_Heiligengrabe,_Abtei,_Dachgeschoss_--_2017_--_9918-24_(bw).jpg",
    "Dietmar Rabich",
    "CC BY-SA 4.0",
    "Abbey attic"
  ],
  [
    "commons-65433162",
    "https://upload.wikimedia.org/wikipedia/commons/b/b4/M%C3%BCnster%2C_Westdeutsche_Lotterie_--_2018_--_0417.jpg",
    "https://commons.wikimedia.org/wiki/File:M%C3%BCnster,_Westdeutsche_Lotterie_--_2018_--_0417.jpg",
    "Dietmar Rabich",
    "CC BY-SA 4.0",
    "Interior architecture"
  ],
  [
    "commons-93725000",
    "https://upload.wikimedia.org/wikipedia/commons/3/3a/D%C3%BClmen%2C_St.-Viktor-Kirche%2C_Innenansicht_--_2020_--_6115.jpg",
    "https://commons.wikimedia.org/wiki/File:D%C3%BClmen,_St.-Viktor-Kirche,_Innenansicht_--_2020_--_6115.jpg",
    "Dietmar Rabich",
    "CC BY-SA 4.0",
    "Church interior"
  ],
  [
    "commons-97553128",
    "https://upload.wikimedia.org/wikipedia/commons/3/34/%E2%80%9C%E5%A4%9C%E9%9B%A8%E9%9C%A7%E6%BF%83%E5%B1%B1%E7%84%A1%E5%BD%A2_%E6%B0%B4%E5%BD%B1%E6%98%8E%E7%85%A7%E5%BD%A9%E9%9C%9E%E5%9F%8E%E2%80%9D_%E5%A4%9C%E4%B9%8B%E5%AF%A7_Serenity_at_Night_SML.20130206.EOSM.01652.P1_%288447582461%29.jpg",
    "https://commons.wikimedia.org/wiki/File:%E2%80%9C%E5%A4%9C%E9%9B%A8%E9%9C%A7%E6%BF%83%E5%B1%B1%E7%84%A1%E5%BD%A2_%E6%B0%B4%E5%BD%B1%E6%98%8E%E7%85%A7%E5%BD%A9%E9%9C%9E%E5%9F%8E%E2%80%9D_%E5%A4%9C%E4%B9%8B%E5%AF%A7_Serenity_at_Night_SML.20130206.EOSM.01652.P1_%288447582461%29.jpg",
    "See-ming Lee from Hong Kong SAR, China",
    "CC BY 2.0",
    "Rainy night city reflection"
  ],
  [
    "commons-9152760",
    "https://upload.wikimedia.org/wikipedia/commons/d/d4/Cullaloe_Wildlife_Reserve_-_geograph.org.uk_-_41354.jpg",
    "https://commons.wikimedia.org/wiki/File:Cullaloe_Wildlife_Reserve_-_geograph.org.uk_-_41354.jpg",
    "Simon Johnston",
    "CC BY-SA 2.0",
    "Wildlife reserve landscape"
  ],
  [
    "commons-25859789",
    "https://upload.wikimedia.org/wikipedia/commons/5/52/D%C3%BClmen%2C_St.-Viktor-Kirche%2C_Pestrillen_--_2010_--_2869.jpg",
    "https://commons.wikimedia.org/wiki/File:D%C3%BClmen,_St.-Viktor-Kirche,_Pestrillen_--_2010_--_2869.jpg",
    "Dietmar Rabich",
    "CC BY-SA 4.0",
    "Church architecture detail"
  ],
  [
    "commons-38359367",
    "https://upload.wikimedia.org/wikipedia/commons/8/89/Juist%2C_Fahrradverleih_--_2014_--_3624.jpg",
    "https://commons.wikimedia.org/wiki/File:Juist,_Fahrradverleih_--_2014_--_3624.jpg",
    "Dietmar Rabich",
    "CC BY-SA 4.0",
    "Bicycle rental street"
  ],
  [
    "commons-38396142",
    "https://upload.wikimedia.org/wikipedia/commons/f/ff/Juist%2C_Strandstra%C3%9Fe_--_2014_--_3644.jpg",
    "https://commons.wikimedia.org/wiki/File:Juist,_Strandstra%C3%9Fe_--_2014_--_3644.jpg",
    "Dietmar Rabich",
    "CC BY-SA 4.0",
    "Bicycles on street"
  ],
  [
    "commons-45413215",
    "https://upload.wikimedia.org/wikipedia/commons/0/03/San_Diego_National_Wildlife_Refuge%2C_California_%2815657233262%29.jpg",
    "https://commons.wikimedia.org/wiki/File:San_Diego_National_Wildlife_Refuge,_California_(15657233262).jpg",
    "Ken Lund from Reno, Nevada, USA",
    "CC BY-SA 2.0",
    "Wildlife refuge landscape"
  ],
  [
    "commons-47010310",
    "https://upload.wikimedia.org/wikipedia/commons/a/ab/Burrowing_Owl_10_myatt_odfw_%287591223746%29.jpg",
    "https://commons.wikimedia.org/wiki/File:Burrowing_Owl_10_myatt_odfw_(7591223746).jpg",
    "Oregon Department of Fish & Wildlife",
    "CC BY-SA 2.0",
    "Burrowing owl"
  ],
  [
    "commons-51971159",
    "https://upload.wikimedia.org/wikipedia/commons/8/8e/Streams_Provide_Crucial_Habitat_for_Fish_and_Wildlife_%288527850665%29.jpg",
    "https://commons.wikimedia.org/wiki/File:Streams_Provide_Crucial_Habitat_for_Fish_and_Wildlife_(8527850665).jpg",
    "USEPA Environmental-Protection-Agency",
    "Public domain",
    "Wildlife stream habitat"
  ],
  [
    "commons-71261772",
    "https://upload.wikimedia.org/wikipedia/commons/0/0d/The_Eagle_Soars_%28262206489%29.jpeg",
    "https://commons.wikimedia.org/wiki/File:The_Eagle_Soars_(262206489).jpeg",
    "Sibin Mohan",
    "CC BY-SA 3.0",
    "Eagle in mountain valley"
  ],
  [
    "commons-76218553",
    "https://upload.wikimedia.org/wikipedia/commons/8/84/Commercial_Boulevard%2C_Lauderdale_by_the_Sea%2C_Florida_-_Louie%27s_Diner_Steve_D%27s_Cafe.jpg",
    "https://commons.wikimedia.org/wiki/File:Commercial_Boulevard,_Lauderdale_by_the_Sea,_Florida_-_Louie%27s_Diner_Steve_D%27s_Cafe.jpg",
    "Elvert Barnes",
    "CC BY 2.0",
    "Diner street scene"
  ],
  [
    "commons-93093270",
    "https://upload.wikimedia.org/wikipedia/commons/0/03/Morning_winter_sunrise_over_Little_Redfish_Lake_Idaho_-_Flickr_-_Knowles_Gallery.jpg",
    "https://commons.wikimedia.org/wiki/File:Morning_winter_sunrise_over_Little_Redfish_Lake_Idaho_-_Flickr_-_Knowles_Gallery.jpg",
    "Charles Knowles from Meridian Idaho, USA",
    "CC BY 2.0",
    "Winter lake sunrise"
  ],
  [
    "commons-95134990",
    "https://upload.wikimedia.org/wikipedia/commons/c/c9/Centro_Cultural_de_Bel%C3%A9m%2C_-Architecture_detail-_%281992%29_%2850330056176%29.jpg",
    "https://commons.wikimedia.org/wiki/File:Centro_Cultural_de_Bel%C3%A9m,_-Architecture_detail-_(1992)_(50330056176).jpg",
    "Pedro Ribeiro Simões from Lisboa, Portugal",
    "CC BY 2.0",
    "Cultural center architecture"
  ],
  [
    "commons-97594898",
    "https://upload.wikimedia.org/wikipedia/commons/8/80/Pano_%E5%B1%B1%E6%9D%B1%E6%B3%B0%E5%B1%B1%E7%BA%9C%E8%BB%8A%E6%97%85%E9%81%8A%E4%BA%BA%E6%B5%81_%E5%B1%B1%E4%B8%9C%E6%B3%B0%E5%B1%B1%E7%BC%86%E8%BD%A6%E6%97%85%E6%B8%B8%E4%BA%BA%E6%B5%81_Shandong_Province_Mount_Tai_Cable_Car_Tourism_Human_Logistics_%E4%B8%AD%E5%9C%8B%E6%97%85%E9%81%8A_%E4%B8%AD%E5%9B%BD%E6%97%85%E6%B8%B8_China_Tourism_SML.20121011.7D.09508-09509.Pano_%288372527765%29.jpg",
    "https://commons.wikimedia.org/wiki/File:Pano_%E5%B1%B1%E6%9D%B1%E6%B3%B0%E5%B1%B1%E7%BA%9C%E8%BB%8A%E6%97%85%E9%81%8A%E4%BA%BA%E6%B5%81_%E5%B1%B1%E4%B8%9C%E6%B3%B0%E5%B1%B1%E7%BC%86%E8%BD%A6%E6%97%85%E6%B8%B8%E4%BA%BA%E6%B5%81_Shandong_Province_Mount_Tai_Cable_Car_Tourism_Human_Logistics_%E4%B8%AD%E5%9C%8B%E6%97%85%E9%81%8A_%E4%B8%AD%E5%9B%BD%E6%97%85%E6%B8%B8_China_Tourism_SML.20121011.7D.09508-09509.Pano_%288372527765%29.jpg",
    "See-ming Lee from Hong Kong SAR, China",
    "CC BY 2.0",
    "Mount Tai cable car panorama"
  ],
  [
    "commons-107361485",
    "https://upload.wikimedia.org/wikipedia/commons/3/38/M%C3%BCnster%2C_Aasee_--_2021_--_9792.jpg",
    "https://commons.wikimedia.org/wiki/File:M%C3%BCnster,_Aasee_--_2021_--_9792.jpg",
    "Dietmar Rabich",
    "CC BY-SA 4.0",
    "Münster lake"
  ],
  [
    "commons-123177152",
    "https://upload.wikimedia.org/wikipedia/commons/d/d7/Dining_District%2C_Al_Ghurair_Center_%5E1_-_Flickr_-_Abubakr_Saeed.jpg",
    "https://commons.wikimedia.org/wiki/File:Dining_District,_Al_Ghurair_Center_%5E1_-_Flickr_-_Abubakr_Saeed.jpg",
    "Abubakr Saeed",
    "CC BY 2.0",
    "Dining district"
  ],
  [
    "commons-159552153",
    "https://upload.wikimedia.org/wikipedia/commons/9/91/K%C5%82adka_pieszo-rowerowa_do_osiedla_Nafotwa_i_na_peron_stacji_kolejowej_Sosnowiec-Po%C5%82udniowy%2C_Sosnowiec-%C5%9Ar%C3%B3dmie%C5%9Bcie%2C_17.10..2021_036.jpg",
    "https://commons.wikimedia.org/wiki/File:K%C5%82adka_pieszo-rowerowa_do_osiedla_Nafotwa_i_na_peron_stacji_kolejowej_Sosnowiec-Po%C5%82udniowy,_Sosnowiec-%C5%9Ar%C3%B3dmie%C5%9Bcie,_17.10..2021_036.jpg",
    "Krzysztof Popławski",
    "CC BY-SA 4.0",
    "Pedestrian bicycle bridge"
  ],
  [
    "commons-163308840",
    "https://upload.wikimedia.org/wikipedia/commons/c/c0/Right_on_spot_%5Eexplore_-_Flickr_-_Carlos_Eduardo_Joos.jpg",
    "https://commons.wikimedia.org/wiki/File:Right_on_spot_%5Eexplore_-_Flickr_-_Carlos_Eduardo_Joos.jpg",
    "Carlos Eduardo Joos",
    "CC BY 2.0",
    "Wildlife macro image"
  ],
  [
    "commons-185489671",
    "https://upload.wikimedia.org/wikipedia/commons/b/bd/PM_031440_E_NA.jpg",
    "https://commons.wikimedia.org/wiki/File:PM_031440_E_NA.jpg",
    "PMRMaeyaert",
    "CC BY-SA 4.0",
    "Mountain landscape"
  ],
  [
    "commons-186406345",
    "https://upload.wikimedia.org/wikipedia/commons/a/af/Oudeschild_%28NL%29%2C_Ortsansicht_--_2026_--_0469.jpg",
    "https://commons.wikimedia.org/wiki/File:Oudeschild_(NL),_Ortsansicht_--_2026_--_0469.jpg",
    "Dietmar Rabich",
    "CC BY-SA 4.0",
    "Oudeschild town view"
  ],
  [
    "commons-198165965",
    "https://upload.wikimedia.org/wikipedia/commons/c/c1/Exterior_view_of_the_Turnova_tower_and_surrounding_modern_architecture_in_Turnhout%2C_Belgium%2C_featuring_a_tall_gridded_high-rise_building_alongside_a_white-facaded_block_with_large_rectangular_windows_and_a_lower_glass-fronted_volume..jpg",
    "https://commons.wikimedia.org/wiki/File:Exterior_view_of_the_Turnova_tower_and_surrounding_modern_architecture_in_Turnhout,_Belgium,_featuring_a_tall_gridded_high-rise_building_alongside_a_white-facaded_block_with_large_rectangular_windows_and_a_lower_glass-fronted_volume..jpg",
    "NTVMedia",
    "CC BY-SA 3.0",
    "Turnova tower architecture"
  ],
  [
    "commons-202589155",
    "https://upload.wikimedia.org/wikipedia/commons/c/c9/Kaiser-Wilhelm-Ged%C3%A4chtniskirche-Bei-Nacht-2026.jpg",
    "https://commons.wikimedia.org/wiki/File:Kaiser-Wilhelm-Gedächtniskirche-Bei-Nacht-2026.jpg",
    "Tuxyso",
    "CC BY-SA 4.0",
    "Church exterior at night"
  ],
  [
    "commons-550193",
    "https://upload.wikimedia.org/wikipedia/commons/b/bd/Somalia_marketplace_2_DoD.JPG",
    "https://commons.wikimedia.org/wiki/File:Somalia_marketplace_2_DoD.JPG",
    "JO1 Joe Gawlowicz",
    "Public domain",
    "Market scene"
  ],
  [
    "commons-57437721",
    "https://upload.wikimedia.org/wikipedia/commons/9/9b/Going_-_sandhopper_%28Talitrus_saltator%29_%288666909448%29.jpg",
    "https://commons.wikimedia.org/wiki/File:Going_-_sandhopper_(Talitrus_saltator)_(8666909448).jpg",
    "marsupium photography",
    "CC BY-SA 2.0",
    "Sandhopper macro"
  ],
  [
    "commons-71409235",
    "https://upload.wikimedia.org/wikipedia/commons/1/14/Soviet_Architecture_%28219655151%29.jpeg",
    "https://commons.wikimedia.org/wiki/File:Soviet_Architecture_(219655151).jpeg",
    "Edgar Cherkasov",
    "CC BY-SA 3.0",
    "Soviet architecture"
  ],
  [
    "commons-76104760",
    "https://upload.wikimedia.org/wikipedia/commons/b/bc/Melons_%284363800386%29.jpg",
    "https://commons.wikimedia.org/wiki/File:Melons_(4363800386).jpg",
    "Leonora (Ellie) Enking from East Preston, United Kingdom",
    "CC BY-SA 2.0",
    "Melons still life"
  ],
  [
    "commons-168318690",
    "https://upload.wikimedia.org/wikipedia/commons/f/f7/Prisioner_-_Flickr_-_Carlos_Eduardo_Joos.jpg",
    "https://commons.wikimedia.org/wiki/File:Prisioner_-_Flickr_-_Carlos_Eduardo_Joos.jpg",
    "Carlos Eduardo Joos",
    "CC BY 2.0",
    "Wildlife close-up"
  ]
] as const;
const SID_SYNTHETIC = [
  {
    "row": 0,
    "imgId": "full_synthetic_063970"
  },
  {
    "row": 25,
    "imgId": "full_synthetic_019429"
  },
  {
    "row": 51,
    "imgId": "full_synthetic_000898"
  },
  {
    "row": 82,
    "imgId": "full_synthetic_046499"
  },
  {
    "row": 109,
    "imgId": "full_synthetic_009360"
  },
  {
    "row": 124,
    "imgId": "full_synthetic_069447"
  },
  {
    "row": 143,
    "imgId": "full_synthetic_048545"
  },
  {
    "row": 155,
    "imgId": "full_synthetic_057970"
  },
  {
    "row": 170,
    "imgId": "full_synthetic_030532"
  },
  {
    "row": 191,
    "imgId": "full_synthetic_030064"
  },
  {
    "row": 198,
    "imgId": "full_synthetic_029276"
  },
  {
    "row": 217,
    "imgId": "full_synthetic_013373"
  },
  {
    "row": 250,
    "imgId": "full_synthetic_054167"
  },
  {
    "row": 267,
    "imgId": "full_synthetic_064858"
  },
  {
    "row": 289,
    "imgId": "full_synthetic_047809"
  },
  {
    "row": 305,
    "imgId": "full_synthetic_008179"
  },
  {
    "row": 329,
    "imgId": "full_synthetic_068413"
  },
  {
    "row": 355,
    "imgId": "full_synthetic_013255"
  },
  {
    "row": 379,
    "imgId": "full_synthetic_049400"
  },
  {
    "row": 394,
    "imgId": "full_synthetic_055289"
  },
  {
    "row": 409,
    "imgId": "full_synthetic_065734"
  },
  {
    "row": 421,
    "imgId": "full_synthetic_004102"
  },
  {
    "row": 433,
    "imgId": "full_synthetic_028741"
  },
  {
    "row": 447,
    "imgId": "full_synthetic_068812"
  },
  {
    "row": 472,
    "imgId": "full_synthetic_061516"
  },
  {
    "row": 493,
    "imgId": "full_synthetic_004644"
  },
  {
    "row": 520,
    "imgId": "full_synthetic_005724"
  },
  {
    "row": 541,
    "imgId": "full_synthetic_055368"
  },
  {
    "row": 560,
    "imgId": "full_synthetic_033324"
  },
  {
    "row": 580,
    "imgId": "full_synthetic_044696"
  },
  {
    "row": 607,
    "imgId": "full_synthetic_013649"
  },
  {
    "row": 626,
    "imgId": "full_synthetic_055330"
  },
  {
    "row": 644,
    "imgId": "full_synthetic_002519"
  },
  {
    "row": 656,
    "imgId": "full_synthetic_062125"
  },
  {
    "row": 690,
    "imgId": "full_synthetic_012794"
  },
  {
    "row": 705,
    "imgId": "full_synthetic_058910"
  },
  {
    "row": 734,
    "imgId": "full_synthetic_063409"
  },
  {
    "row": 755,
    "imgId": "full_synthetic_019681"
  },
  {
    "row": 768,
    "imgId": "full_synthetic_030930"
  },
  {
    "row": 800,
    "imgId": "full_synthetic_069184"
  },
  {
    "row": 823,
    "imgId": "full_synthetic_006709"
  },
  {
    "row": 852,
    "imgId": "full_synthetic_031701"
  },
  {
    "row": 882,
    "imgId": "full_synthetic_018926"
  },
  {
    "row": 894,
    "imgId": "full_synthetic_001362"
  },
  {
    "row": 906,
    "imgId": "full_synthetic_020973"
  },
  {
    "row": 926,
    "imgId": "full_synthetic_048430"
  },
  {
    "row": 940,
    "imgId": "full_synthetic_014350"
  },
  {
    "row": 951,
    "imgId": "full_synthetic_067615"
  },
  {
    "row": 968,
    "imgId": "full_synthetic_033163"
  },
  {
    "row": 995,
    "imgId": "full_synthetic_028599"
  }
] as const;

const BASE = {
  difficulty: 3 as const,
  clue: null,
  approved: true,
  capturedAt: null,
  device: null,
  bytes: 0,
  width: 0,
  height: 0,
  meanLuma: 128,
  dHash: '',
  collectedAt: '2026-12-24',
};

export const DEEP_IMAGE_CHALLENGES: ReviewSourceItem[] = [
  ...COMMONS_REAL.map(([id, file, source, author, license, subject]) => ({
    ...BASE,
    id,
    file,
    source,
    sourceName: 'Wikimedia Commons',
    author,
    license,
    subject,
    isAI: false,
  })),
  ...SID_SYNTHETIC.map(({ row, imgId }) => ({
    ...BASE,
    id: `sidset-${imgId}`,
    file: `/api/challenge/image?row=${row}`,
    source: 'https://huggingface.co/datasets/saberzl/SID_Set',
    sourceName: 'SID-Set · fully synthetic',
    author: 'SID-Set dataset contributors',
    license: 'CC BY 4.0',
    subject: 'Synthetic visual scene',
    isAI: true,
    width: 1024,
    height: 1024,
  })),
];
