A(feature changed)=154  D(main changed)=14
main dirty tracked=15 main untracked=1469
wt   dirty tracked=3 wt   untracked=114

[1] A n B  (main dirty TRACKED  x feature changed  -> blocks ff in main)
(none)

[2] A n C  (main UNTRACKED     x feature changed  -> blocks ff in main)
(none)

[3] D n Wt (wt dirty TRACKED   x main changed     -> blocks merge in wt)
(none)

[4] D n Wu (wt UNTRACKED       x main changed     -> blocks merge in wt)
(none)

[5] A n D  (both sides changed -> merge-tree decides)
js/prefab-kit.js
test/adventure-core.test.js
test/adventure-dims-core.test.js
test/prefab-kit.test.js
test/town-assembly-core.test.js

[6] merge-tree exit=0 (0=clean, 1=conflict)
e34fdcd6abc5284eb980921d05dcfe0ec6260739