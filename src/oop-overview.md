title: Object-oriented programming (OOP) in 15 words
sum: Class, object, interface, inheritance and eleven more. Each word in a few sentences, all with the same example: a hotel for pets.
words: oop object oriented programming concepts four pillars object class constructor enum access modifier interface abstract class encapsulation abstraction inheritance polymorphism association aggregation composition dependency summary cheat sheet
---
**Object-oriented programming (OOP)** means: you build a program out of small helpers. Each helper keeps its own data and does its own job, and they talk to each other. Such a helper is called an **object**.

Fifteen words describe the whole idea. We use one example for all of them: a small hotel where people leave their pets when they travel. Each word has its own full lesson later.

::stack The 15 words, in three groups
cols: Group | The words | What they are about
{tcp} Building blocks | class, object, constructor, access modifiers, interface, abstract class, enum | What a program is made of
{good} Four big ideas | encapsulation, abstraction, inheritance, polymorphism | What makes these blocks useful
{eth} Connections | association, aggregation, composition, dependency | How blocks hold on to each other
::

## Building blocks
### 1 and 2. Class and object
A **class** is the plan. An **object** is one real thing made from the plan. The plan "Dog" exists once. The dogs Rex and Bella exist in the memory of the computer, each with its own values.

::uml One plan, two real dogs
Dog:hl@0.5,0 | - name: String | - meals: int | + feed() | + sound(): String
object rex: Dog@0,1 | name = "Rex" | meals = 2
object bella: Dog@1,1 | name = "Bella" | meals = 0
rex: Dog ..> Dog: made from
bella: Dog ..> Dog: made from
::

What an object knows is its **state** (name, meals). What it can do is its **behaviour** (feed, make a sound). → [Classes and objects](classes-objects.html)

### 3. Constructor
A **constructor** is the piece of code that runs once when an object is made. Its job: nobody ever gets a half-finished object. A pet without a name is refused at the door.

### 4. Enum
An **enum** is a short list of allowed values. A pet is `SMALL` or `LARGE`. With a text field somebody would write "larg" one day, and nobody would notice. → [Enums](enums.html)

### 5. Access modifiers: public, private, protected
They say who may touch what. Private data can only be changed by the object itself.

::stack Who may touch it?
cols: | The class itself | Its children | Everybody
{hot} private | yes | no | no
{warm} protected | yes | yes | no
{good} public | yes | yes | yes
::

(In Java there is a fourth one, without a word in front: all classes in the same folder. In Python an underscore in the name means "private, please".)

### 6. Interface
An **interface** is a promise without code: "I can send a message." It does not say how. The hotel only knows the promise, so later you can use text messages instead of email. → [Interfaces](interfaces.html)

::uml The hotel knows the promise, not the way
PetHotel@0,0 | - messenger: Messenger
interface Messenger:hl@1,0 | + send(text)
EmailMessenger@0.5,1 | SmsMessenger@1.5,1
PetHotel --> Messenger
EmailMessenger ..|> Messenger
SmsMessenger ..|> Messenger
::

### 7. Abstract class
An **abstract class** is a half-finished plan. "Pet" has a name and can be fed, that part is ready. But which sound does it make? This part stays open, and each kind of pet fills it in. You cannot make an object from a half-finished plan.

Here are most of these words in code (the interface is left out):

```java
import java.util.*;

enum Size { SMALL, LARGE }

abstract class Pet {
    private final String name;
    private final Size size;
    private int meals = 0;

    Pet(String name, Size size) {
        if (name.isBlank()) throw new IllegalArgumentException("a pet needs a name");
        this.name = name;
        this.size = size;
    }

    void feed() { meals++; }
    int meals() { return meals; }
    String name() { return name; }
    Size size() { return size; }

    abstract String sound();
}
```
```python
from abc import ABC, abstractmethod
from enum import Enum, auto

class Size(Enum):
    SMALL = auto()
    LARGE = auto()

class Pet(ABC):
    def __init__(self, name: str, size: Size) -> None:
        if not name.strip():
            raise ValueError("a pet needs a name")
        self.name = name
        self.size = size
        self._meals = 0

    def feed(self) -> None:
        self._meals += 1

    def meals(self) -> int:
        return self._meals

    @abstractmethod
    def sound(self) -> str: ...
```

## The four big ideas
### 8. Encapsulation: protect your own data
The number of meals can only go up by feeding. Nobody can write `meals = -5` from outside. The data and its rules live in the same place. → [Encapsulation](encapsulation.html)

::flow The data sits inside, and all ways lead through the methods
Other code:c@0,0 | feed():s@1,0 | meals = 2:hl@2,0
Other code#2:c@0,1
Other code > feed(): allowed
feed() > meals = 2: adds 1
Other code#2 => meals = 2: meals = -5 is refused
::

### 9. Abstraction: show the what, hide the how
`hotel.checkIn(rex)` is one line. Behind it the hotel looks for a room of the right size, writes a note and tells the owner. The caller needs none of that. → [Abstraction](abstraction.html)

### 10. Inheritance: a dog is a kind of pet
**Inheritance** means that a class takes everything from its parent and adds or changes something. Dog and Cat take over name, size and feeding, and only say which sound they make. → [Inheritance](inheritance.html)

::uml Dog and Cat take over everything from Pet
abstract Pet@0.5,0 | - name: String | - meals: int | + feed() | + sound(): String *
Dog@0,1 | + sound(): String | Cat@1,1 | + sound(): String
Dog --|> Pet
Cat --|> Pet
::

### 11. Polymorphism: one call, different answers
You ask every pet for its sound with the same line. Each one answers in its own way, and your code does not need to know which kind it is. → [Polymorphism](polymorphism.html)

```java
class Dog extends Pet {
    Dog(String name, Size size) { super(name, size); }

    @Override
    String sound() { return "Woof"; }
}

class Cat extends Pet {
    Cat(String name) { super(name, Size.SMALL); }

    @Override
    String sound() { return "Meow"; }
}

List<Pet> guests = List.of(new Dog("Rex", Size.LARGE), new Cat("Mia"));
for (Pet p : guests) {
    p.feed();
    System.out.println(p.name() + " says " + p.sound());
}
```
```python
class Dog(Pet):
    def sound(self) -> str:
        return "Woof"

class Cat(Pet):
    def __init__(self, name: str) -> None:
        super().__init__(name, Size.SMALL)

    def sound(self) -> str:
        return "Meow"

guests: list[Pet] = [Dog("Rex", Size.LARGE), Cat("Mia")]
for p in guests:
    p.feed()
    print(f"{p.name} says {p.sound()}")
```
```text
Rex says Woof
Mia says Meow
```

::useq The same question, two answers
Your code | rex: Dog | mia: Cat
0>1: sound()
1-->0: "Woof"
0>2: sound()
2-->0: "Meow"
::

## Four kinds of connections
### 12. Association: they know each other
A pet knows its owner, so the hotel can call. Both live their own lives. → [Association](association.html)

### 13. Aggregation: a group has members
A walking group has five dogs. If the group is cancelled today, the dogs are still there. → [Aggregation](aggregation.html)

### 14. Composition: the whole owns its parts
The hotel has rooms. If the hotel is torn down, its rooms are gone too. → [Composition](composition.html)

### 15. Dependency: only for a moment
When a pet leaves, the hotel uses a printer to print the bill. After that it forgets the printer. → [Dependency](dependency.html)

::uml All four connections in the pet hotel, from loose to tight
Bill@0,0 | Pet@1,0 | WalkingGroup@2,0 | PetHotel@3,0
Printer@0,1 | Owner@1,1 | Dog@2,1 | Room@3,1
Bill ..> Printer: uses
Pet --> Owner: knows
WalkingGroup o-- * Dog: has
PetHotel *-- * Room: owns
::

> tip: How to remember it|"Uses" for a moment, "knows" for long, "has" but does not own, "owns" for life. The later the word in this row, the tighter the connection.

::stack All 15 again, in one line each
cols: Word | In one sentence
{tcp} Class, object | The plan, and one real thing made from it
{tcp} Constructor | Runs once at birth, refuses half-finished objects
{tcp} Enum | A short fixed list of values
{tcp} Access modifiers | Who may touch what
{tcp} Interface | A promise without code
{tcp} Abstract class | A half-finished plan that others complete
{good} Encapsulation | The object guards its own data
{good} Abstraction | One simple call, the hard part is hidden
{good} Inheritance | "Is a kind of", takes over from the parent
{good} Polymorphism | Same call, each object answers in its own way
{eth} Association, aggregation | Knows. Has, but does not own
{eth} Composition, dependency | Owns for life. Uses for a moment
::

## The official words
| They say | It means |
| **Pillars of OOP** | Another name for the four big ideas |
| **Instance** | Another word for an object. Rex is an instance of Dog |
| **Superclass, subclass** | The parent and the child, such as Pet and Dog |
| **Attribute** | Another word for a field, such as the name |
| **Overriding** | A child writes its own version of a method, such as `sound()` |

!! Encapsulation protects the data, abstraction hides the difficulty. One is about who may touch it, the other is about how much you must know.
!! I use inheritance only when the sentence "a dog is a pet" is really true. If I just want to use some code, I hold an object instead.
!! Polymorphism lets me add a new kind of pet without touching the code that feeds and greets them.

?? What is the difference between a class and an object?
A class is the plan and exists once. An object is one real thing made from it, with its own values. There can be thousands.
?? Name the four big ideas of OOP.
Encapsulation, abstraction, inheritance and polymorphism.
?? What can an abstract class have that a pure promise cannot?
Its own fields and finished code that all children share. An interface is mainly the promise.
?? Hotel and rooms, or team and players: which one is composition?
Hotel and rooms. The rooms cannot live without the hotel. Players go on without the team, so that is aggregation.
?? Why is an enum better than a text for the size of a pet?
Only the listed values are possible. A typing mistake is found before the program runs or right when it is read.
